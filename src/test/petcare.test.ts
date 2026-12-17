import { describe, expect, it } from "vitest";

import {
  bookingInputSchema,
  canClientCancel,
  formatDuration,
  formatRupiah,
  nextStatuses,
  serviceInputSchema,
} from "@/lib/petcare";

describe("booking rules", () => {
  it("lets a client cancel only bookings that have not finished", () => {
    expect(canClientCancel("pending")).toBe(true);
    expect(canClientCancel("confirmed")).toBe(true);
    expect(canClientCancel("completed")).toBe(false);
    expect(canClientCancel("cancelled")).toBe(false);
  });

  it("moves a booking forward only: pending, confirmed, completed", () => {
    expect(nextStatuses("pending")).toEqual(["confirmed", "cancelled"]);
    expect(nextStatuses("confirmed")).toEqual(["completed", "cancelled"]);
    expect(nextStatuses("completed")).toEqual([]);
    expect(nextStatuses("cancelled")).toEqual([]);
  });

  it("rejects a booking without a valid schedule", () => {
    const base = {
      pet_id: "30000000-0000-0000-0000-000000000001",
      service_id: "10000000-0000-0000-0000-000000000001",
      notes: "",
    };
    expect(bookingInputSchema.safeParse({ ...base, scheduled_at: "besok" }).success).toBe(false);
    const ok = bookingInputSchema.safeParse({ ...base, scheduled_at: "2030-01-05T02:00:00.000Z" });
    expect(ok.success).toBe(true);
    expect(ok.data?.notes).toBeNull();
  });
});

describe("services", () => {
  it("rejects a negative price", () => {
    const result = serviceInputSchema.safeParse({
      name: "Mandi",
      category: "grooming",
      description: "",
      price_idr: -1,
      duration_minutes: 60,
      is_active: true,
    });
    expect(result.success).toBe(false);
  });

  it("formats prices in rupiah and durations in Indonesian", () => {
    expect(formatRupiah(175000).replace(/\s/g, " ")).toBe("Rp 175.000");
    expect(formatDuration(20)).toBe("20 menit");
    expect(formatDuration(120)).toBe("2 jam");
    expect(formatDuration(1440)).toBe("1 malam");
  });
});
