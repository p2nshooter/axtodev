// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test, Vm} from "forge-std/Test.sol";
import {KaryaBahari, IRate} from "../src/KaryaBahari.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

contract Dolar is ERC20 {
    constructor() ERC20("USD Coin", "USDC") {}
    function decimals() public pure override returns (uint8) { return 6; }
    function cetak(address a, uint256 n) external { _mint(a, n); }
}
contract Kurs is IRate {
    int256 public harga;
    uint256 public pada;
    function atur(int256 h, uint256 p) external { harga = h; pada = p; }
    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) { return (1, harga, pada, pada, 1); }
}
struct Panggilan { address target; bool allowFailure; uint256 value; bytes callData; }
struct Hasil { bool success; bytes returnData; }
interface IMulticall3 { function aggregate3Value(Panggilan[] calldata) external payable returns (Hasil[] memory); }
/// Pencipta yang dompetnya kontrak dan mencoba masuk lagi saat menerima ETH.
contract DompetNakal {
    KaryaBahari karya; bytes ulang; bool public dicoba;
    function siapkan(KaryaBahari k, bytes calldata d) external { karya = k; ulang = d; }
    receive() external payable { (bool ok, ) = address(karya).call(ulang); require(!ok); dicoba = true; }
}

contract KaryaBahariTest is Test {
    address constant PENYEBAR = 0x4e59b44847b379578588920cA78FbF26c0B4956C;
    IMulticall3 constant BANYAK = IMulticall3(0xcA11bde05977b3631167028862bE2a173976CA11);
    bytes32 constant GARAM = keccak256("mediabahari.id");
    string constant KODE = "MB-7K2QX-91TRA";
    bytes32 constant SIDIK = keccak256("berkas asli");
    uint256 kunci = 0xA11CE;
    address pencipta = makeAddr("pencipta");
    address pembeli = makeAddr("pembeli");
    address penanda;
    Dolar usdc;
    Kurs kurs;
    KaryaBahari karya;

    function setUp() public {
        vm.warp(1_798_500_000);
        penanda = vm.addr(kunci);
        vm.etch(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913, address(new Dolar()).code);
        vm.etch(0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70, address(new Kurs()).code);
        vm.etch(PENYEBAR, hex"7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe03601600081602082378035828234f58015156039578182fd5b8082525050506014600cf3");
        vm.etch(address(BANYAK), vm.parseBytes(vm.readFile("multicall3.hex")));
        usdc = Dolar(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913);
        kurs = Kurs(0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70);
        kurs.atur(4_000e8, block.timestamp - 60);
        karya = KaryaBahari(alamat(pencipta));
    }

    function kodeAwal(address c) internal view returns (bytes memory) { return abi.encodePacked(type(KaryaBahari).creationCode, abi.encode(c, penanda, SIDIK, KODE)); }
    function alamat(address c) internal view returns (address) { return vm.computeCreate2Address(GARAM, keccak256(kodeAwal(c)), PENYEBAR); }
    function pasang() internal { (bool ok, ) = PENYEBAR.call(abi.encodePacked(GARAM, kodeAwal(pencipta))); assertTrue(ok); }
    function tanda(uint256 k, address di, address kepada, address mata, uint256 harga, uint256 batas) internal view returns (bytes memory) {
        bytes32 dom = keccak256(abi.encode(keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"), keccak256("Media Bahari"), keccak256("1"), block.chainid, di));
        bytes32 isi = keccak256(abi.encode(keccak256("Sale(address to,address currency,uint256 price,uint256 deadline)"), kepada, mata, harga, batas));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(k, keccak256(abi.encodePacked("\x19\x01", dom, isi)));
        return abi.encodePacked(r, s, v);
    }
    function sah(address mata, uint256 harga) internal view returns (bytes memory) { return tanda(kunci, address(karya), pembeli, mata, harga, block.timestamp + 1200); }

    /// Alamat dihitung sejak karya terbit; pembeli memasang, membayar, dan menerima karyanya dalam satu transaksi.
    function test_satu_transaksi_eth() public {
        assertEq(address(karya).code.length, 0);
        uint256 harga = 62.5 ether; // US$250.000
        vm.deal(pembeli, 70 ether);
        Panggilan[] memory p = new Panggilan[](2);
        p[0] = Panggilan(PENYEBAR, true, 0, abi.encodePacked(GARAM, kodeAwal(pencipta)));
        p[1] = Panggilan(address(karya), false, harga, abi.encodeCall(KaryaBahari.buy, (pembeli, address(0), harga, block.timestamp + 1200, sah(address(0), harga))));
        vm.recordLogs();
        vm.prank(pembeli);
        uint256 g = gasleft();
        BANYAK.aggregate3Value{value: harga}(p);
        emit log_named_uint("gas pemasangan dan pembelian", g - gasleft());
        assertEq(karya.ownerOf(1), pembeli);
        assertEq(pencipta.balance, harga);
        assertEq(address(BANYAK).balance, 0);
        // tercatat dicetak oleh alamat pencipta, lalu berpindah ke pembeli
        Vm.Log[] memory l = vm.getRecordedLogs(); perpindahan(l, 0, address(0), pencipta); perpindahan(l, 1, pencipta, pembeli);
        assertEq(karya.name(), "Media Bahari MB-7K2QX-91TRA");
        assertEq(karya.symbol(), "BAHARI");
        assertEq(karya.tokenURI(1), "https://mediabahari.id/nft/MB-7K2QX-91TRA.json");
        assertEq(karya.contractURI(), "https://mediabahari.id/nft/MB-7K2QX-91TRA-koleksi.json");
        assertEq(karya.fingerprint(), SIDIK);
        assertEq(karya.owner(), pencipta);
        assertEq(karya.totalSupply(), 1);
        (address r, uint256 n) = karya.royaltyInfo(1, 1000 ether);
        assertEq(r, pencipta); assertEq(n, 25 ether);
        assertTrue(karya.supportsInterface(0x80ac58cd) && karya.supportsInterface(0x2a55205a) && karya.supportsInterface(0x5b5e139f) && karya.supportsInterface(0x01ffc9a7));
    }
    function perpindahan(Vm.Log[] memory l, uint256 ke, address dari, address ku) internal view {
        uint256 n;
        for (uint256 i; i < l.length; i++) if (l[i].emitter == address(karya) && l[i].topics[0] == keccak256("Transfer(address,address,uint256)")) {
            if (n == ke) { assertEq(address(uint160(uint256(l[i].topics[1]))), dari); assertEq(address(uint160(uint256(l[i].topics[2]))), ku); return; }
            n++;
        }
        assertTrue(false, "perpindahan tidak ada");
    }

    /// Orang lain memasang kontraknya lebih dulu: situs melihat kontraknya sudah ada, lalu pembeli langsung membeli.
    function test_dipasang_orang_lain_dulu() public {
        vm.prank(makeAddr("orang lain")); pasang();
        uint256 harga = 25 ether; vm.deal(pembeli, harga); bytes memory t = sah(address(0), harga);
        vm.prank(pembeli); karya.buy{value: harga}(pembeli, address(0), harga, block.timestamp + 1200, t);
        assertEq(karya.ownerOf(1), pembeli); assertEq(pencipta.balance, harga);
    }

    /// Alamat pencipta diganti, sekecil apa pun: alamat kontraknya ikut berubah.
    function test_ganti_pencipta_ganti_alamat() public {
        assertTrue(alamat(makeAddr("pencuri")) != address(karya));
    }

    function test_usdc() public {
        pasang();
        uint256 harga = 250_000e6; usdc.cetak(pembeli, harga);
        bytes memory t = sah(address(usdc), harga);
        vm.expectRevert(); karya.buy(pembeli, address(usdc), harga, block.timestamp + 1200, t); // belum ada izin
        vm.prank(pembeli); usdc.approve(address(karya), harga);
        vm.prank(makeAddr("siapa saja")); // yang membayar tetap pembelinya
        karya.buy(pembeli, address(usdc), harga, block.timestamp + 1200, t);
        assertEq(usdc.balanceOf(pencipta), harga); assertEq(usdc.balanceOf(pembeli), 0); assertEq(karya.ownerOf(1), pembeli);
        vm.expectRevert(KaryaBahari.AlreadySold.selector); karya.buy(pembeli, address(usdc), harga, block.timestamp + 1200, t);
    }

    /// Kunci penanda bocor: tetap tidak bisa membeli di bawah US$100.000, dengan USDC maupun ETH.
    function test_harga_terendah_terkunci() public {
        pasang();
        bytes memory t = sah(address(usdc), 99_999e6);
        vm.expectRevert(KaryaBahari.BelowMinimum.selector); karya.buy(pembeli, address(usdc), 99_999e6, block.timestamp + 1200, t);
        assertEq(karya.minimum(address(0)), 24.5 ether);
        t = sah(address(0), 24.4 ether); vm.deal(address(this), 100 ether);
        vm.expectRevert(KaryaBahari.BelowMinimum.selector); karya.buy{value: 24.4 ether}(pembeli, address(0), 24.4 ether, block.timestamp + 1200, t);
        kurs.atur(4_000e8, block.timestamp - 4 hours); t = sah(address(0), 90 ether);
        vm.expectRevert(KaryaBahari.NoCurrentRate.selector); karya.buy{value: 90 ether}(pembeli, address(0), 90 ether, block.timestamp + 1200, t);
        kurs.atur(0, block.timestamp);
        vm.expectRevert(KaryaBahari.NoCurrentRate.selector); karya.buy{value: 90 ether}(pembeli, address(0), 90 ether, block.timestamp + 1200, t);
    }

    function test_tanda_palsu_dan_kedaluwarsa() public {
        pasang(); usdc.cetak(pembeli, 1e12); vm.prank(pembeli); usdc.approve(address(karya), 1e12);
        uint256 h = 100_000e6; uint256 b = block.timestamp + 1200;
        bytes memory palsu = tanda(0xBAD, address(karya), pembeli, address(usdc), h, b);
        vm.expectRevert(KaryaBahari.BadSignature.selector); karya.buy(pembeli, address(usdc), h, b, palsu);
        bytes memory karyaLain = tanda(kunci, address(0x1234), pembeli, address(usdc), h, b);
        vm.expectRevert(KaryaBahari.BadSignature.selector); karya.buy(pembeli, address(usdc), h, b, karyaLain);
        bytes memory t = sah(address(usdc), h);
        vm.expectRevert(KaryaBahari.BadSignature.selector); karya.buy(address(this), address(usdc), h, b, t); // pembeli lain
        vm.expectRevert(KaryaBahari.BadSignature.selector); karya.buy(pembeli, address(usdc), h + 1, b, t); // harga lain
        vm.expectRevert(KaryaBahari.BadPayment.selector); karya.buy(pembeli, address(0xdead), h, b, t); // mata uang lain
        vm.warp(b + 1);
        vm.expectRevert(KaryaBahari.Expired.selector); karya.buy(pembeli, address(usdc), h, b, t);
        assertEq(karya.totalSupply(), 0);
    }

    function test_jumlah_eth_harus_tepat() public {
        pasang(); vm.deal(address(this), 100 ether); bytes memory t = sah(address(0), 30 ether);
        vm.expectRevert(KaryaBahari.BadPayment.selector); karya.buy{value: 29 ether}(pembeli, address(0), 30 ether, block.timestamp + 1200, t);
        vm.expectRevert(KaryaBahari.BadPayment.selector); karya.buy{value: 31 ether}(pembeli, address(0), 30 ether, block.timestamp + 1200, t);
        usdc.cetak(pembeli, 1e12); vm.prank(pembeli); usdc.approve(address(karya), 1e12); t = sah(address(usdc), 100_000e6);
        vm.expectRevert(KaryaBahari.BadPayment.selector); karya.buy{value: 1}(pembeli, address(usdc), 100_000e6, block.timestamp + 1200, t);
    }

    /// Dompet pencipta berupa kontrak yang mencoba membeli lagi saat menerima ETH: ditolak, tidak ada yang tercetak dua kali.
    function test_masuk_ulang() public {
        DompetNakal d = new DompetNakal(); KaryaBahari k = new KaryaBahari(address(d), penanda, SIDIK, KODE);
        uint256 b = block.timestamp + 1200; bytes memory t = tanda(kunci, address(k), pembeli, address(0), 30 ether, b);
        d.siapkan(k, abi.encodeCall(KaryaBahari.buy, (pembeli, address(0), 30 ether, b, t)));
        vm.deal(address(this), 30 ether); k.buy{value: 30 ether}(pembeli, address(0), 30 ether, b, t);
        assertTrue(d.dicoba()); assertEq(k.ownerOf(1), pembeli); assertEq(address(d).balance, 30 ether);
    }

    /// Karya yang dibayar di luar rantai (rupiah): butuh dua tanda tangan, dompet pencipta dan mediabahari.id. Satu kunci saja tidak cukup.
    function test_serah_terima_dua_kunci() public {
        uint256 kp = 0xC0DE; address c = vm.addr(kp); KaryaBahari k = new KaryaBahari(c, penanda, SIDIK, KODE); uint256 b = block.timestamp + 1 days;
        bytes memory sp = serah(kp, address(k), pembeli, b); bytes memory ss = serah(kunci, address(k), pembeli, b);
        vm.expectRevert(KaryaBahari.BadSignature.selector); k.handOver(pembeli, b, sp, sp); // kunci pencipta saja
        vm.expectRevert(KaryaBahari.BadSignature.selector); k.handOver(pembeli, b, ss, ss); // kunci situs saja
        vm.expectRevert(KaryaBahari.BadSignature.selector); k.handOver(address(this), b, sp, ss); // penerima diganti
        vm.expectRevert(KaryaBahari.BadSignature.selector); k.handOver(pembeli, b + 1, sp, ss); // batas waktu diganti
        uint256 lagi = vm.snapshotState(); vm.warp(b + 1); vm.expectRevert(KaryaBahari.Expired.selector); k.handOver(pembeli, b, sp, ss); vm.revertToState(lagi);
        k.handOver(pembeli, b, sp, ss); assertEq(k.ownerOf(1), pembeli);
        vm.expectRevert(KaryaBahari.AlreadySold.selector); k.handOver(pembeli, b, sp, ss);
        bytes memory t = tanda(kunci, address(k), pembeli, address(usdc), 100_000e6, b); vm.expectRevert(KaryaBahari.AlreadySold.selector); k.buy(pembeli, address(usdc), 100_000e6, b, t);
    }
    function serah(uint256 k, address di, address kepada, uint256 batas) internal view returns (bytes memory) {
        bytes32 dom = keccak256(abi.encode(keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"), keccak256("Media Bahari"), keccak256("1"), block.chainid, di));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(k, keccak256(abi.encodePacked("\x19\x01", dom, keccak256(abi.encode(keccak256("Handover(address to,uint256 deadline)"), kepada, batas)))));
        return abi.encodePacked(r, s, v);
    }

    /// Tidak ada satu pun fungsi pengubah: pemilik, penanda, alamat bayar, tautan, pencetakan, pemutakhiran.
    function test_tidak_ada_pintu_belakang() public {
        pasang();
        string[12] memory f = ["transferOwnership(address)", "renounceOwnership()", "setSigner(address)", "setCreator(address)", "setURIs(string,string)", "setBaseURI(string)", "upgradeTo(address)", "upgradeToAndCall(address,bytes)", "mint(address,uint256)", "withdraw()", "pause()", "setRoyaltyReceiver(address)"];
        for (uint256 i; i < f.length; i++) {
            vm.prank(pencipta);
            (bool ok, ) = address(karya).call(abi.encodeWithSelector(bytes4(keccak256(bytes(f[i]))), pencipta, uint256(64), uint256(0)));
            assertFalse(ok, f[i]);
        }
        vm.deal(address(this), 1 ether); (bool terima, ) = address(karya).call{value: 1}(""); assertFalse(terima);
    }

    function test_jual_lagi_bebas() public {
        test_usdc(); address kedua = makeAddr("kedua");
        vm.prank(pencipta); vm.expectRevert(); karya.transferFrom(pembeli, kedua, 1); // pencipta tidak punya kuasa atas karyanya lagi
        vm.prank(pembeli); karya.transferFrom(pembeli, kedua, 1); assertEq(karya.ownerOf(1), kedua);
    }

    function test_pemasangan_salah_ditolak() public {
        vm.expectRevert(KaryaBahari.BadConstruction.selector); new KaryaBahari(address(0), penanda, SIDIK, KODE);
        vm.expectRevert(KaryaBahari.BadConstruction.selector); new KaryaBahari(pencipta, address(0), SIDIK, KODE);
        vm.expectRevert(KaryaBahari.BadConstruction.selector); new KaryaBahari(pencipta, penanda, 0, KODE);
        vm.expectRevert(KaryaBahari.BadConstruction.selector); new KaryaBahari(pencipta, penanda, SIDIK, "MB-1");
    }
}
