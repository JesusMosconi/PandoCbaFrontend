"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";

export default function FooterCondicional() {
  const pathname = usePathname();
  return pathname === "/admin" || pathname.startsWith("/admin/") ? null : <Footer />;
}
