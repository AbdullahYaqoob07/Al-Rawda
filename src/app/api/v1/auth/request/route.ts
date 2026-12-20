import { otp } from "@/server/otp";

export function POST(request: Request) {
  return otp(request, false);
}
