// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {IERC2981} from "@openzeppelin/contracts/interfaces/IERC2981.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ShortString, ShortStrings} from "@openzeppelin/contracts/utils/ShortStrings.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IRate {
    function latestRoundData() external view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80);
}

/// @title Media Bahari — one work, one contract, one token.
/// @notice Every work of the news site mediabahari.id has a contract address of its own, fixed the day the work is
///         published (CREATE2). The contract is put on the chain by its first buyer, in the same transaction that pays for
///         the work and mints token 1, the only token it will ever have.
///
///         Nothing in it can be changed by anyone: there is no administrator, no upgrade, no second mint, and no function
///         that sets an owner, a payment address, a price signer or a link. The creator's address is part of the code the
///         contract address is computed from, so another creator address would be another contract address.
///
///         The price is signed by mediabahari.id for one buyer and a short time. The code itself refuses every price below
///         MINIMUM_USD, so even a stolen signing key could neither redirect a payment nor sell a work cheaply.
///
///         A work paid outside the chain (in Indonesia only rupiah are legal tender) is handed over with two signatures, the
///         creator's own wallet and mediabahari.id. Neither of the two keys can move a work alone.
contract KaryaBahari is ERC721, IERC2981, EIP712 {
    using SafeERC20 for IERC20;
    using ShortStrings for string;
    using ShortStrings for ShortString;

    /// @notice USDC and the Chainlink ETH/USD rate on Base.
    IERC20 public constant USDC = IERC20(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913);
    IRate public constant ETH_USD = IRate(0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70);
    /// @notice No work is ever sold below this price, whatever has been signed.
    uint256 public constant MINIMUM_USD = 100_000;
    uint256 public constant ROYALTY_BPS = 250;
    uint256 public constant maxSupply = 1;
    bytes32 public constant SALE_TYPEHASH = keccak256("Sale(address to,address currency,uint256 price,uint256 deadline)");
    bytes32 public constant HANDOVER_TYPEHASH = keccak256("Handover(address to,uint256 deadline)");

    /// @notice Created the work, mints it, receives the payment and the resale royalty.
    address public immutable creator;
    /// @notice Signs the price on behalf of mediabahari.id.
    address public immutable signer;
    /// @notice SHA-256 of the master file: the picture without the watermark, or the production file of a film. It proves
    ///         which file belongs to this token.
    bytes32 public immutable fingerprint;
    ShortString private immutable _code;

    event Purchased(address indexed to, address currency, uint256 price);
    event HandedOver(address indexed to);
    /// @dev ERC-7572
    event ContractURIUpdated();

    error BadConstruction();
    error AlreadySold();
    error Expired();
    error BadPayment();
    error BelowMinimum();
    error NoCurrentRate();
    error BadSignature();
    error PaymentFailed();

    constructor(address creator_, address signer_, bytes32 fingerprint_, string memory code_)
        ERC721(string.concat("Media Bahari ", code_), "BAHARI")
        EIP712("Media Bahari", "1")
    {
        if (creator_ == address(0) || signer_ == address(0) || fingerprint_ == 0 || bytes(code_).length != 14) revert BadConstruction();
        creator = creator_;
        signer = signer_;
        fingerprint = fingerprint_;
        _code = code_.toShortString();
        emit ContractURIUpdated();
    }

    /// @notice Buy the work for `price` (wei when `currency` is 0, else USDC units), as signed by mediabahari.id for `to`
    ///         until `deadline`. The payment goes to the creator and the token to `to`, or nothing happens at all.
    ///         With USDC, `to` pays and must have approved this contract. The caller pays the gas.
    function buy(address to, address currency, uint256 price, uint256 deadline, bytes calldata signature) external payable {
        if (block.timestamp > deadline) revert Expired();
        if (currency != address(0) && currency != address(USDC)) revert BadPayment();
        if (price < minimum(currency)) revert BelowMinimum();
        _check(signer, keccak256(abi.encode(SALE_TYPEHASH, to, currency, price, deadline)), signature);
        _release(to);
        if (currency == address(0)) {
            if (msg.value != price) revert BadPayment();
            (bool ok, ) = payable(creator).call{value: price}("");
            if (!ok) revert PaymentFailed();
        } else {
            if (msg.value != 0) revert BadPayment();
            USDC.safeTransferFrom(to, creator, price);
        }
        emit Purchased(to, currency, price);
    }

    /// @notice Hand over a work paid outside the chain. Needs the signature of the creator's wallet and that of
    ///         mediabahari.id; the caller, usually the buyer, pays only the gas.
    function handOver(address to, uint256 deadline, bytes calldata byCreator, bytes calldata bySigner) external {
        if (block.timestamp > deadline) revert Expired();
        bytes32 content = keccak256(abi.encode(HANDOVER_TYPEHASH, to, deadline));
        _check(creator, content, byCreator);
        _check(signer, content, bySigner);
        _release(to);
        emit HandedOver(to);
    }

    function _check(address who, bytes32 content, bytes calldata signature) private view {
        if (ECDSA.recover(_hashTypedDataV4(content), signature) != who) revert BadSignature();
    }

    /// @dev The creator mints the work and hands it to its first owner. No callback to either: nothing can re-enter here.
    function _release(address to) private {
        if (_ownerOf(1) != address(0)) revert AlreadySold();
        _mint(creator, 1);
        _transfer(creator, to, 1);
    }

    /// @notice The lowest price the code accepts, in units of `currency`. For ETH at the current rate, less 2 % because the
    ///         rate may move between the quote and the purchase.
    function minimum(address currency) public view returns (uint256) {
        if (currency != address(0)) return MINIMUM_USD * 1e6;
        (, int256 rate, , uint256 at, ) = ETH_USD.latestRoundData();
        if (rate <= 0 || at + 3 hours < block.timestamp) revert NoCurrentRate();
        return (MINIMUM_USD * 1e26 * 98) / (uint256(rate) * 100);
    }

    /// @notice The serial code of the work, for example MB-7K2QX-91TRA.
    function code() public view returns (string memory) {
        return _code.toString();
    }

    /// @notice Marketplaces read this to know who created the collection. The address holds no power over the contract.
    function owner() external view returns (address) {
        return creator;
    }

    function totalSupply() external view returns (uint256) {
        return _ownerOf(1) == address(0) ? 0 : 1;
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        return string.concat("https://mediabahari.id/nft/", code(), ".json");
    }

    function contractURI() external view returns (string memory) {
        return string.concat("https://mediabahari.id/nft/", code(), "-koleksi.json");
    }

    function royaltyInfo(uint256, uint256 price) external view returns (address, uint256) {
        return (creator, (price * ROYALTY_BPS) / 10_000);
    }

    function supportsInterface(bytes4 id) public view override(ERC721, IERC165) returns (bool) {
        return id == type(IERC2981).interfaceId || super.supportsInterface(id);
    }
}
