import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'老五老｜新案文件整合助手',description:'匯入照會單、核對資料、審閱四份文件後下載。'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="zh-Hant"><body>{children}</body></html>}
