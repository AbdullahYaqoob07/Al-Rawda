import { adultAuth } from "@/server/otp";

export function POST(request: Request) {
  return adultAuth(request, "password");
}
