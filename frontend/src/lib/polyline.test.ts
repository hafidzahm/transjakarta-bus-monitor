// Sampel polyline NYATA dari GET /v2/route/7B (4 Des 2026, guest token):
// inbound 7B-R04 (1024 karakter) dan outbound 7B-R03 (1294 karakter).
// Decode yang benar (presisi 5): inbound 348 titik, outbound 453 titik;
// titik pertama/terakhir = halte pertama/terakhir persis.
import { describe, expect, it } from "vitest";
import { decodePolyline, straightLineCoords } from "./polyline";

const INBOUND_7B = 'dlbe@axzjSCm@Y[[Kc@RkAJeMDaAGY]FqF?oFG{@qBmIMmD?Cc@kRKoFi@sIf@oIK}C??Kk@Gm@Am@?gATiA\\_AhAoBvBaEzAsCFKF[By@GgAa@uDc@{E@u@MaCAaADcUB]BsIEkBKyCYm@EO?GDMLKNAFBVdABj@@??dBGrFAtGBhCAxC???|@H^DF^PfHFlCA@?~DGbI_@vE]rBM|E]dCYrE_@@AxMiA?IjDUn@GxASvAQ^GEiB?AC}@@qHCiI??A}@AUKg@m@qB?QLUAC@BlAw@j@WPODI?KaAiCW_AA?aAqEYq@A?s@kAIi@MkDAuABaB??FwDFmAJiE?o@BcC?AA?E{E?Mx@Et@I`@M@DpD{@d@[R]HwC?ADcBBkMAkADwMByADaF@kB@uAIm@EeBFsG??Dm@Jy@z@_CFQZ}@h@_BbC_EjAoAx@cAn@_APc@FQ?i@AoE@QXuBBgAIcCMaCGqEKiBCOnDy@@AlA[NC@?F?f@BxE|@d@FZ?b@KxBaA@A~CaBt@k@V]Re@RgAHk@tARZBfAC@?rJ[@AnEUjCSr@KTIrBgA@A~EgC^QLCZC\\@rAN@?pC\\xCHp@?@?|@?|@G~Ee@x@SxAe@fDwAfBgA~BeBxBoA??tC_B|BsA@A|IkFbDgBf@Iz@?\\FxCv@j@JhFz@@?rBXzE~@T@~FHjA@l@CrAO~AYpAW~Bg@??xCo@`Ew@hEq@lAIr@?nCV@?pIdAxAVjBb@pDjAhEbBf@XfExCv@n@zElDvBbB@?zC~B|ChCtAh@vDnBpCjA\\@^A\\EZIZM??tD{IjAoD`B_E@AR{@PsAFcA?{@AACkASeCaAoHYuBA?g@oD_@wB{AwH_@{BE?D?AE_AwFiAwFK@JAu@aEg@eFCk@Co@M_O?cDBiCHoAFILI`@GZBXVp@lANNlDlCTVVd@J^VpAZfB?HN~AAZId@O\\eApBaE|GI\\AZ?\\@RTtAn@?h@a@Tg@lDoAvBw@ZUNW@oBDi@\\_@vAu@v@GB@RN^^RXHXC`@QViAn@Yb@';
const OUTBOUND_7B = 'tioe@qjjkSDBQT]Lq@PyDrAQHo@To@\\[VW\\mA~AWFKHNr@j@hF^`C??FVLz@Jf@Ll@Hd@F`@D`@Fb@?@B?vB`N??@?nAzJ??f@zDDrA?h@???hAAtAMlA[vAo@lBo@rA?@g@jA]z@CCyAxDq@vAWXy@V??OFMHKJOVKZ]TSHe@S?AeEqBcEsBaBuAKMaHsFA???mC}BcGsE??a@]q@g@m@c@AAe@[q@_@_@Qo@Wu@YqAc@oA_@{@[kA]e@Ko@O{@MA??DA?aFq@mBUA???gBSy@E_ABuFt@eHtA??C@iATaATy@PaANcARcAPa@Fs@Dm@AeC?qACo@EQC??w@GiAWq@Og@IcAMe@I??k@Ig@GcAOuASy@QqA]aAUcAQa@?i@D_@Pc@Ri@Zy@f@m@ZwAv@iBbAoAv@g@XGD??}@j@uAt@yA|@eAh@??MFe@V_Al@gAx@y@f@y@f@aAf@cAd@k@Vo@Ts@Pi@Li@Fe@Ho@F]BYBa@BmADc@@{@?M?}@CA???aAEkAIi@Iw@Ka@C@?A?gAKY@KBcG|CA@@?eAl@cA`@]Hc@DyCP?H?IsH\\oBJeCHgBLULUPMLk@j@_@Z]b@c@Z{Ax@mAr@??{Ap@[NUJWDS@a@Ce@IeB[kB_@QCO@O@s@R??}@VuA^MFIHGP?h@BpBCjAB~@D|@FpAJdBC~@Ih@Gh@Gr@?r@?t@?vA?dAE^g@|@u@jASd@c@fAy@nAg@r@MVWf@QXKVOf@EL??g@vAk@bBG`@?ZAhA??A^I~AAdAGhC??AREtDEzEKlB?r@???lBEjGClGCpFCbFAzBATCDCJOLYLiB^g@J??yAZ}ALMBGDAJAhA@fC??C?CxB@p@KhEGfAGzC?@E`C@lAF|AFrABZDNFJh@t@??RZd@hB`AxDBFC@A?`AlC?JEHQNk@Vo@^]VMT?PFRd@|AJf@@T@j@@jC?tEBfBCpDD`EA^sGx@}AN??oEVeGp@yF`@eCVcPjA??@?mAJgGTyDFC?wB@_JEyBY{@Ao@QsC}@g@GoAg@gAi@sAu@AK?MDKJEJC|BnA??@?jCjApAd@vA`@rAPPIJSByGRuB?gA?C?ABeGEkBKyCYm@EO?GDMLKNAFBVdAB|@??@?AbEEbCAtGIfAEnR@`AJpAL|@d@zG`@vD@b@EfAIb@Uh@m@`AyBbEaAdBk@dAWn@Md@CZCx@FbANvA????D`A?v@At@a@nFA^nAr]HhG????B|@J|BtBjI@T@vLB~@AhBDxEAzKHTb@d@x@F??jIC`@CTG^QXSVYX[j@_A\\oAFw@@iJ?k@';

describe("decodePolyline (sampel nyata /v2/route/7B)", () => {
  it("inbound: 348 titik, ujung = Blok M Jalur 2 -> Kampung Rambutan 1", () => {
    const pts = decodePolyline(INBOUND_7B);
    expect(pts).toHaveLength(348);
    expect(pts[0][0]).toBeCloseTo(106.802091, 4);
    expect(pts[0][1]).toBeCloseTo(-6.243393, 4);
    expect(pts[347][0]).toBeCloseTo(106.881859, 4);
    expect(pts[347][1]).toBeCloseTo(-6.30955, 4);
  });

  it("outbound: 453 titik, ujung terbalik", () => {
    const pts = decodePolyline(OUTBOUND_7B);
    expect(pts).toHaveLength(453);
    expect(pts[0][0]).toBeCloseTo(106.881859, 4);
    expect(pts[0][1]).toBeCloseTo(-6.30955, 4);
    expect(pts[452][0]).toBeCloseTo(106.802091, 4);
    expect(pts[452][1]).toBeCloseTo(-6.243393, 4);
  });

  it("string kosong/undefined -> [] (bukan error)", () => {
    expect(decodePolyline("")).toEqual([]);
    expect(decodePolyline(undefined)).toEqual([]);
    expect(decodePolyline(null)).toEqual([]);
  });

  it("string terpotong -> mengembalikan titik yang sempat ter-decode (tidak throw)", () => {
    expect(() => decodePolyline(INBOUND_7B.slice(0, 50))).not.toThrow();
  });
});

describe("straightLineCoords (fallback)", () => {
  it("hanya halte berkoordinat, berurutan", () => {
    expect(
      straightLineCoords([
        { lat: -6.24, lon: 106.82 },
        {},
        { lat: -6.25, lon: 106.83 },
      ]),
    ).toEqual([
      [106.82, -6.24],
      [106.83, -6.25],
    ]);
  });
});
