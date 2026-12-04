import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { TjService } from "./tj.service";
import type { AreaLevel } from "./topics";

@Controller("api")
export class TjController {
  constructor(private readonly tj: TjService) {}

  @Get("health")
  health() {
    return { ok: true, service: "bus-monitor-backend" };
  }

  @Get("config")
  async config() {
    return this.tj.getBrokerUrl();
  }

  @Get("seeds")
  seeds() {
    return this.tj.getSeeds();
  }

  @Post("topics")
  async topics(
    @Body() body: { latitude: number; longitude: number; routes?: string[]; areaLevel?: AreaLevel; radius?: number },
  ) {
    const areaLevel: AreaLevel =
      body.areaLevel === 1 || body.areaLevel === 3 ? body.areaLevel : 2;
    return this.tj.getTopics(body.latitude, body.longitude, body.routes, areaLevel, body.radius);
  }

  @Get("stops/:code")
  async stop(@Param("code") code: string) {
    return this.tj.getStop(code);
  }

  @Get("stops")
  async stops(
    @Query("latitude") latitude: string,
    @Query("longitude") longitude: string,
    @Query("radius") radius?: string,
    @Query("search_by") searchBy?: string,
    @Query("limit") limit?: string,
  ) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (searchBy) return this.tj.searchStops(searchBy, lat, lon, limit ? Number(limit) : 3);
    return this.tj.getNearby(lat, lon, radius ? Number(radius) : 10);
  }

  @Get("routes/:id")
  async route(@Param("id") id: string) {
    return this.tj.getRoute(id);
  }

  @Get("routes")
  async routes() {
    return this.tj.getRoutes();
  }
}
