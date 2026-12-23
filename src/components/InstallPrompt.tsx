"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function InstallPrompt() {
  const pathname = usePathname();
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    const onInstalled = () => { setInstalled(true); setInstallEvent(null); };
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const formFocusedRoute = pathname === "/enquire" || pathname.startsWith("/vendor/onboarding") || pathname === "/signup" || pathname === "/login" || pathname === "/reset-password" || pathname === "/forgot-password";
  if (!installEvent || installed || formFocusedRoute) return null;
  const install = async () => {
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };
  return (
    <aside className="wedvira-install-prompt" role="region" aria-label="Install WEDVIRA" style={{position:"fixed",zIndex:50,left:12,right:12,bottom:"max(12px, env(safe-area-inset-bottom))",maxWidth:520,margin:"0 auto",padding:"13px 15px",background:"#101b31",color:"#f6f4ef",border:"1px solid #b8a17a",boxShadow:"0 10px 35px #101b3140",display:"flex",alignItems:"center",gap:12}}>
      <div style={{flex:1}}>
        <strong style={{display:"block",fontSize:13,letterSpacing:1}}>WEDVIRA APP</strong>
        <span style={{fontSize:11,opacity:.82}}>Add to your home screen for quick access.</span>
      </div>
      <button onClick={install} style={{border:0,background:"#eee8dc",color:"#101b31",padding:"10px 13px",fontSize:11,fontWeight:700,cursor:"pointer"}}>INSTALL</button>
      <button onClick={()=>setInstallEvent(null)} aria-label="Dismiss install prompt" style={{border:0,background:"transparent",color:"#f6f4ef",fontSize:18,cursor:"pointer"}}>×</button>
    </aside>
  );
}
