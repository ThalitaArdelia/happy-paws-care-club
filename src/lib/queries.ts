import { queryOptions } from "@tanstack/react-query";

import { getMyAccount, listPublicServices } from "./petcare.functions";

export const publicServicesQuery = queryOptions({
  queryKey: ["public-services"],
  queryFn: () => listPublicServices(),
  staleTime: 60_000,
});

export const queryKeys = {
  account: (userId: string) => ["account", userId],
  pets: (userId: string) => ["my-pets", userId],
  bookings: (userId: string) => ["my-bookings", userId],
  adminStats: ["admin", "stats"],
  adminBookings: ["admin", "bookings"],
  adminServices: ["admin", "services"],
  adminClients: ["admin", "clients"],
};

export const accountQuery = (userId: string) =>
  queryOptions({
    queryKey: queryKeys.account(userId),
    queryFn: () => getMyAccount(),
    staleTime: 30_000,
  });
