// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint32, euint64, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {SepoliaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title SecTrans: Second-hand marketplace (single contract)
/// @notice Uses the exact same FHEVM patterns as the official template:
/// - FHE.fromExternal() to ingest frontend encrypted inputs
/// - FHE operations (e.g., add) to update ciphertext state
/// - FHE.allowThis / FHE.allow to set decryption authorizations
/// - Frontend decrypts with Relayer SDK userDecrypt (testnet-compatible)
contract SecTrans is ERC721, Ownable, SepoliaConfig {
    using Strings for uint256;

    struct Item {
        address seller;
        uint256 priceWei;
        string name;
        string description;
        string image;
        bool listed;
    }

    uint256 private _nextTokenId = 1;
    mapping(uint256 => Item) private _items;
    // FHE-encrypted views (uint32). Uninitialized entries behave like ZeroHash.
    mapping(uint256 => euint32) private _encViews;

    // Base metadata prefix (e.g., could be set to ipfs://CID/ in production)
    string private _baseUri;

    event ItemListed(uint256 indexed tokenId, address indexed seller, uint256 priceWei);
    event ItemDelisted(uint256 indexed tokenId);
    event ItemPurchased(uint256 indexed tokenId, address indexed buyer, uint256 priceWei);
    event ItemRelisted(uint256 indexed tokenId, address indexed seller, uint256 priceWei);
    event ViewsIncremented(uint256 indexed tokenId, uint32 delta);

    constructor(string memory baseUri_) ERC721("SecTransItem", "STI") Ownable(msg.sender) {
        _baseUri = baseUri_;
    }

    // ----------------------------
    // ERC721 metadata
    // ----------------------------
    function _baseURI() internal view override returns (string memory) {
        return _baseUri;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "token not exist");
        return string(abi.encodePacked(_baseUri, tokenId.toString(), ".json"));
    }

    // ----------------------------
    // Mint and list
    // ----------------------------
    function mintAndList(
        string calldata name,
        string calldata description,
        string calldata image,
        uint256 priceWei
    ) external returns (uint256 tokenId) {
        require(bytes(name).length > 0, "name required");
        require(priceWei > 0, "price > 0");

        tokenId = _nextTokenId++;
        _safeMint(msg.sender, tokenId);

        _items[tokenId] = Item({
            seller: msg.sender,
            priceWei: priceWei,
            name: name,
            description: description,
            image: image,
            listed: true
        });

        emit ItemListed(tokenId, msg.sender, priceWei);
    }

    // Delist
    function delist(uint256 tokenId) external {
        Item storage it = _items[tokenId];
        require(_ownerOf(tokenId) != address(0), "token not exist");
        require(ownerOf(tokenId) == msg.sender, "not owner");
        require(it.listed == true, "not listed");
        it.listed = false;
        emit ItemDelisted(tokenId);
    }

    // Relist (resale by current owner)
    function relist(uint256 tokenId, uint256 newPriceWei) external {
        require(_ownerOf(tokenId) != address(0), "token not exist");
        require(ownerOf(tokenId) == msg.sender, "not owner");
        require(newPriceWei > 0, "price > 0");
        Item storage it = _items[tokenId];
        it.priceWei = newPriceWei;
        it.seller = msg.sender;
        it.listed = true;
        emit ItemRelisted(tokenId, msg.sender, newPriceWei);
    }

    // Buy
    function buy(uint256 tokenId) external payable {
        Item storage it = _items[tokenId];
        require(_ownerOf(tokenId) != address(0), "token not exist");
        require(it.listed == true, "not listed");
        require(msg.value == it.priceWei, "invalid price");

        address prevOwner = ownerOf(tokenId);
        address seller = it.seller;
        require(prevOwner == seller, "seller changed");

        it.listed = false;

        // Payout
        (bool ok, ) = seller.call{value: msg.value}("");
        require(ok, "pay failed");

        // Transfer NFT
        _transfer(prevOwner, msg.sender, tokenId);

        emit ItemPurchased(tokenId, msg.sender, it.priceWei);
    }

    // ----------------------------
    // FHE views (ciphertext)
    // ----------------------------
    /// @notice Returns the encrypted views handle (to be decrypted client-side)
    function getEncryptedViews(uint256 tokenId) external view returns (euint32) {
        require(_ownerOf(tokenId) != address(0), "token not exist");
        return _encViews[tokenId];
    }

    /// @notice Adds an encrypted delta (euint32) to the views, mirroring the official template pattern
    /// @param encDelta external encrypted handle, created by frontend via Relayer SDK
    /// @param inputProof proof associated with the encrypted input
    function addViews(uint256 tokenId, externalEuint32 encDelta, bytes calldata inputProof) external {
        // Convert external handle to internal ciphertext
        euint32 delta = FHE.fromExternal(encDelta, inputProof);
        // Simplified example: no extra range checks
        require(_ownerOf(tokenId) != address(0), "token not exist");
        // Homomorphic add
        _encViews[tokenId] = FHE.add(_encViews[tokenId], delta);

        // Authorization (same as FHECounter): contract + caller can decrypt
        FHE.allowThis(_encViews[tokenId]);
        FHE.allow(_encViews[tokenId], msg.sender);

        emit ViewsIncremented(tokenId, 0); // do not leak cleartext in events
    }

    // ----------------------------
    // Read-only: listing data (no cleartext views)
    // ----------------------------
    function getItem(uint256 tokenId)
        external
        view
        returns (
            address seller,
            uint256 priceWei,
            string memory name,
            string memory description,
            string memory image,
            bool listed
        )
    {
        require(_ownerOf(tokenId) != address(0), "token not exist");
        Item storage it = _items[tokenId];
        return (it.seller, it.priceWei, it.name, it.description, it.image, it.listed);
    }

    /// @notice Returns the current highest tokenId (for frontend iteration)
    function maxTokenId() external view returns (uint256) {
        return _nextTokenId > 0 ? _nextTokenId - 1 : 0;
    }
}


