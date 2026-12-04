import { Test } from "@nestjs/testing";
import { TjController } from "./tj.controller";
import { TjService } from "./tj.service";

describe("TjController", () => {
  let controller: TjController;
  const fake = {
    getBrokerUrl: jest.fn().mockResolvedValue({ broker: "wss://mqtt.tj.co.id:8084/mqtt", source: "fallback" }),
    getSeeds: jest.fn().mockReturnValue({ stops: [], routes: {} }),
    getTopics: jest.fn().mockResolvedValue({ topics: ["/mobile_armada/+/7B/#"], source: "route-fallback" }),
    getStop: jest.fn().mockResolvedValue({ stop_id: "G00272" }),
    getNearby: jest.fn().mockResolvedValue({ data: [] }),
    searchStops: jest.fn().mockResolvedValue({ data: [] }),
    getRoute: jest.fn().mockResolvedValue({ route: "7B" }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [TjController],
      providers: [{ provide: TjService, useValue: fake }],
    }).compile();
    controller = module.get(TjController);
  });

  it("GET /api/health", () => {
    expect(controller.health()).toEqual({ ok: true, service: "bus-monitor-backend" });
  });

  it("GET /api/config meneruskan broker dari service", async () => {
    await expect(controller.config()).resolves.toEqual({
      broker: "wss://mqtt.tj.co.id:8084/mqtt",
      source: "fallback",
    });
  });

  it("POST /api/topics meneruskan lat/lon/rute + areaLevel default 2", async () => {
    await controller.topics({ latitude: -6.24, longitude: 106.82, routes: ["7B"] });
    expect(fake.getTopics).toHaveBeenCalledWith(-6.24, 106.82, ["7B"], 2, undefined);
    await controller.topics({ latitude: -6.24, longitude: 106.82, areaLevel: 3 });
    expect(fake.getTopics).toHaveBeenCalledWith(-6.24, 106.82, undefined, 3, undefined);
  });

  it("v1.6.0 — POST /api/topics meneruskan radius viewport peta", async () => {
    await controller.topics({ latitude: -6.24, longitude: 106.82, radius: 2 });
    expect(fake.getTopics).toHaveBeenCalledWith(-6.24, 106.82, undefined, 2, 2);
  });

  it("GET /api/stops bercabang search vs nearby dari query", async () => {
    await controller.stops("-6.24", "106.82", undefined, "patra", "3");
    expect(fake.searchStops).toHaveBeenCalledWith("patra", -6.24, 106.82, 3);
    await controller.stops("-6.24", "106.82", "10");
    expect(fake.getNearby).toHaveBeenCalledWith(-6.24, 106.82, 10);
  });
});
