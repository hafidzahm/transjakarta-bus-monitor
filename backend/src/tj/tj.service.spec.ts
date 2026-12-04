// Tes TjService dengan fetch global di-stub — TIDAK ADA panggilan jaringan
// nyata, TIDAK ADA token yang ditulis ke file/log.
import { TjService } from "./tj.service";
import { buildRouteTopics, buildTopics } from "./topics";

type FetchStub = (url: string, init?: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

function stubFetch(handler: (url: string, init?: any) => { status: number; body: any }): FetchStub {
  const calls: Array<{ url: string; init?: any }> = [];
  const fn = (async (url: string, init?: any) => {
    calls.push({ url, init });
    const r = handler(url, init);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body };
  }) as FetchStub;
  (fn as any).calls = calls;
  return fn;
}

describe("TjService", () => {
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  it("login guest body {} dan token dipakai sebagai Bearer, tidak bocor ke hasil", async () => {
    const fetchFn = stubFetch((url) => {
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "TOKEN-RAHASIA" } };
      if (url.endsWith("/v1/bus-stop/H00123P"))
        return { status: 200, body: { stop_id: "G00272", stop_name: "Mampang Prapatan" } };
      return { status: 404, body: {} };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    const stop = await svc.getStop("H00123P");
    expect(stop.stop_name).toBe("Mampang Prapatan");
    const calls = (fetchFn as any).calls;
    expect(calls[0].url).toContain("/v1/auth/login/guest");
    expect(calls[0].init.body).toBe("{}");
    expect(calls[1].init.headers["Authorization"]).toBe("Bearer TOKEN-RAHASIA");
    expect(JSON.stringify(stop)).not.toContain("TOKEN-RAHASIA");
    // login kedua memakai cache (tidak ada panggilan login baru)
    await svc.getStop("H00123P");
    expect((fetchFn as any).calls.filter((c: any) => c.url.endsWith("/v1/auth/login/guest")).length).toBe(1);
  });

  it("401 -> login ulang guest + retry sekali dengan token baru", async () => {
    let logins = 0;
    const fetchFn = stubFetch((url, init) => {
      if (url.endsWith("/v1/auth/login/guest")) {
        logins++;
        return { status: 200, body: { token: logins === 1 ? "LAMA" : "BARU" } };
      }
      if (url.endsWith("/v1/bus-stop/H00123P")) {
        if (init?.headers?.Authorization === "Bearer LAMA") return { status: 401, body: {} };
        return { status: 200, body: { stop_id: "G00272" } };
      }
      return { status: 404, body: {} };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    const stop = await svc.getStop("H00123P");
    expect(stop.stop_id).toBe("G00272");
    expect(logins).toBe(2);
  });

  it("getTopics change_trip + rute_code bila rute diketahui; dinamis bila topics ada", async () => {
    const fetchFn = stubFetch((url, init) => {
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "T" } };
      if (url.endsWith("/v1/bus")) {
        const body = JSON.parse(init.body);
        expect(body.event).toBe("change_trip");
        expect(body.radius).toBe(5);
        expect(body.rute_code).toEqual(["7B"]);
        expect(body.id).toBe("halte");
        return { status: 200, body: { topics: ["/mobile_armada/+/7B/#"] } };
      }
      return { status: 404, body: {} };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    await expect(svc.getTopics(-6.242748, 106.825685, ["7B"])).resolves.toEqual({
      topics: ["/mobile_armada/+/7B/#"],
      source: "dynamic",
    });
  });

  it("getTopics change_loc bila rute belum diketahui; fallback topik rute bila POST gagal", async () => {
    const fetchFn = stubFetch((url, init) => {
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "T" } };
      if (url.endsWith("/v1/bus")) {
        const body = JSON.parse(init.body);
        if (!body.rute_code) {
          expect(body.event).toBe("change_loc");
          expect(body.radius).toBe(5);
        }
        return { status: 500, body: {} };
      }
      return { status: 404, body: {} };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    const noRoutes = await svc.getTopics(-6.24, 106.82, undefined, 2);
    expect(noRoutes.source).toBe("hardcode");
    expect(noRoutes.topics.length).toBe(48);
    const withRoutes = await svc.getTopics(-6.24, 106.82, ["7B", "6"]);
    expect(withRoutes).toEqual({ topics: buildRouteTopics(["7B", "6"]), source: "route-fallback" });
  });

  it("getTopics: topics kosong -> fallback, bukan dinamis", async () => {
    const fetchFn = stubFetch((url) => {
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "T" } };
      if (url.endsWith("/v1/bus")) return { status: 200, body: { topics: [] } };
      return { status: 404, body: {} };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    const r = await svc.getTopics(-6.24, 106.82, ["7B"]);
    expect(r.source).toBe("route-fallback");
  });

  it("getBrokerUrl: config bila ada, fallback bila gagal", async () => {
    const okFetch = stubFetch((url) => {
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "T" } };
      if (url.endsWith("/v1/settings/api/config/mqtt_url"))
        return { status: 200, body: { properties: { url: "wss://mqtt.tj.co.id:8084/mqtt" } } };
      return { status: 404, body: {} };
    });
    global.fetch = okFetch as any;
    await expect(new TjService().getBrokerUrl()).resolves.toEqual({
      broker: "wss://mqtt.tj.co.id:8084/mqtt",
      source: "config",
    });
    const badFetch = stubFetch(() => ({ status: 500, body: {} }));
    global.fetch = badFetch as any;
    await expect(new TjService().getBrokerUrl()).resolves.toEqual({
      broker: "wss://mqtt.tj.co.id:8084/mqtt",
      source: "fallback",
    });
  });

  it("getSeeds: 182 halte, 61 rute", () => {
    const svc = new TjService();
    const seeds = svc.getSeeds();
    expect(seeds.stops.length).toBe(182);
    expect(Object.keys(seeds.routes).length).toBe(61);
  });

  it("buildTopics level 1/2/3 dan buildRouteTopics dedupe", () => {
    expect(buildTopics(1).length).toBe(21);
    expect(buildTopics(2).length).toBe(48);
    expect(buildTopics(3).length).toBe(120);
    expect(buildRouteTopics(["7B", "7B", "6"])).toEqual(["/mobile_armada/+/7B/#", "/mobile_armada/+/6/#"]);
  });

  it("v1.3.0 — getRoutes memakai GET /v2/route dan meneruskan data.routes", async () => {
    const fetchFn = stubFetch((url) => {
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "T" } };
      if (url.endsWith("/v2/route"))
        return { status: 200, body: { data: { routes: [{ route_short_name: "7B", route_long_name: "Kampung Rambutan - Blok M" }] } } };
      return { status: 404, body: {} };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    const data = await svc.getRoutes();
    expect(data.data.routes[0].route_short_name).toBe("7B");
  });

  it("getNearby dan searchStops memakai path v2 yang benar", async () => {
    const seen: string[] = [];
    const fetchFn = stubFetch((url) => {
      seen.push(url);
      if (url.endsWith("/v1/auth/login/guest")) return { status: 200, body: { token: "T" } };
      return { status: 200, body: { data: [] } };
    });
    global.fetch = fetchFn as any;
    const svc = new TjService();
    await svc.getNearby(-6.24, 106.82, 10);
    await svc.searchStops("patra", -6.24, 106.82, 3);
    expect(seen.some((u) => u.includes("/v2/bus-stop?latitude=-6.24&longitude=106.82&radius=10"))).toBe(true);
    expect(seen.some((u) => u.includes("/v2/bus-stop?search_by=patra&limit=3"))).toBe(true);
  });
});
