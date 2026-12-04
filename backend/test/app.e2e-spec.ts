import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { TjService } from "../src/tj/tj.service";

// E2E dengan TjService palsu: tidak ada panggilan jaringan nyata.
const fakeService = {
  getBrokerUrl: jest.fn().mockResolvedValue({ broker: "wss://mqtt.tj.co.id:8084/mqtt", source: "fallback" }),
  getSeeds: jest.fn().mockReturnValue({ stops: [{ code: "H00123P" }], routes: { "7B": {} } }),
  getTopics: jest.fn().mockResolvedValue({ topics: ["/mobile_armada/+/7B/#"], source: "dynamic" }),
  getStop: jest.fn().mockResolvedValue({ stop_id: "G00272", stop_name: "Mampang Prapatan" }),
  getNearby: jest.fn().mockResolvedValue({ data: [] }),
  searchStops: jest.fn().mockResolvedValue({ data: [] }),
  getRoute: jest.fn().mockResolvedValue({ id: "7B" }),
};

describe("App e2e", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TjService)
      .useValue(fakeService)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/health", async () => {
    await request(app.getHttpServer()).get("/api/health").expect(200).expect({ ok: true, service: "bus-monitor-backend" });
  });

  it("GET /api/config", async () => {
    await request(app.getHttpServer())
      .get("/api/config")
      .expect(200)
      .expect({ broker: "wss://mqtt.tj.co.id:8084/mqtt", source: "fallback" });
  });

  it("POST /api/topics", async () => {
    await request(app.getHttpServer())
      .post("/api/topics")
      .send({ latitude: -6.242748, longitude: 106.825685, routes: ["7B"] })
      .expect(201)
      .expect({ topics: ["/mobile_armada/+/7B/#"], source: "dynamic" });
  });

  it("GET /api/stops/:code", async () => {
    await request(app.getHttpServer())
      .get("/api/stops/H00123P")
      .expect(200)
      .expect({ stop_id: "G00272", stop_name: "Mampang Prapatan" });
  });

  it("GET /api/stops?search_by memakai cabang search", async () => {
    await request(app.getHttpServer())
      .get("/api/stops?search_by=patra&limit=3&latitude=-6.24&longitude=106.82")
      .expect(200);
    expect(fakeService.searchStops).toHaveBeenCalledWith("patra", -6.24, 106.82, 3);
  });
});
