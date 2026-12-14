import type { Metadata } from "next";
export const metadata: Metadata = {
  title:"Relay · Sales desk",
  description:"Private Trello sales simulation with lead qualification and reporting.",
  icons:{icon:"/favicon.svg"}
};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><head><link rel="stylesheet" href="/desk.css"/></head><body>{children}</body></html>;
}
