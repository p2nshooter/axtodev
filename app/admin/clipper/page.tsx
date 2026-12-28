"use client";
/* Portal page: rendered in the browser only, so its code stays out of the Cloudflare Worker
 * (free plan, 3 MB). The page itself is ./_page.tsx. */
import dynamic from "next/dynamic";
export default dynamic(() => import("./_page"), { ssr: false });
