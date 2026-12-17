import { useEffect, useState } from "react";

/** The current time, read after mount so server and browser render the same first frame. */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);
  return now;
}
