// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {KaryaBahari} from "../src/KaryaBahari.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

struct Panggilan { address target; bool allowFailure; uint256 value; bytes callData; }
struct Hasil { bool success; bytes returnData; }
interface IMulticall3 { function aggregate3Value(Panggilan[] calldata) external payable returns (Hasil[] memory); }

/// Salinan jaringan Base yang sesungguhnya: USDC asli, kurs Chainlink asli, penyebar CREATE2 dan Multicall3 asli. Tidak ada yang dikirim.
contract CabangTest is Test {
    address constant PENYEBAR = 0x4e59b44847b379578588920cA78FbF26c0B4956C;
    IMulticall3 constant BANYAK = IMulticall3(0xcA11bde05977b3631167028862bE2a173976CA11);
    IERC20 constant USDC = IERC20(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913);
    bytes32 constant GARAM = keccak256("mediabahari.id");
    uint256 kunci = 0xA11CE;
    address pencipta = makeAddr("pencipta"); address pembeli = makeAddr("pembeli");
    KaryaBahari karya; bytes awal;

    function setUp() public {
        vm.createSelectFork(vm.envString("BASE_RPC"), vm.envUint("BLOK"));
        awal = abi.encodePacked(type(KaryaBahari).creationCode, abi.encode(pencipta, vm.addr(kunci), keccak256("asli"), "MB-7K2QX-91TRA"));
        karya = KaryaBahari(vm.computeCreate2Address(GARAM, keccak256(awal), PENYEBAR));
    }
    function sah(address mata, uint256 harga) internal view returns (bytes memory) {
        bytes32 dom = keccak256(abi.encode(keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"), keccak256("Media Bahari"), keccak256("1"), uint256(8453), address(karya)));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(kunci, keccak256(abi.encodePacked("\x19\x01", dom, keccak256(abi.encode(keccak256("Sale(address to,address currency,uint256 price,uint256 deadline)"), pembeli, mata, harga, block.timestamp + 1200)))));
        return abi.encodePacked(r, s, v);
    }
    function test_eth_di_base() public {
        uint256 harga = 100 ether; vm.deal(pembeli, harga); Panggilan[] memory p = new Panggilan[](2);
        p[0] = Panggilan(PENYEBAR, false, 0, abi.encodePacked(GARAM, awal));
        p[1] = Panggilan(address(karya), false, harga, abi.encodeCall(KaryaBahari.buy, (pembeli, address(0), harga, block.timestamp + 1200, sah(address(0), harga))));
        vm.prank(pembeli); BANYAK.aggregate3Value{value: harga}(p);
        assertEq(karya.ownerOf(1), pembeli); assertEq(pencipta.balance, harga);
        emit log_named_decimal_uint("harga terendah dalam ETH sekarang", karya.minimum(address(0)), 18);
    }
    function test_usdc_di_base() public {
        (bool ok, ) = PENYEBAR.call(abi.encodePacked(GARAM, awal)); assertTrue(ok);
        uint256 harga = 250_000e6; deal(address(USDC), pembeli, harga);
        vm.startPrank(pembeli); USDC.approve(address(karya), harga); karya.buy(pembeli, address(USDC), harga, block.timestamp + 1200, sah(address(USDC), harga)); vm.stopPrank();
        assertEq(USDC.balanceOf(pencipta), harga); assertEq(karya.ownerOf(1), pembeli);
    }
}
