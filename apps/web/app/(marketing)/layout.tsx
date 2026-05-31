import { Nav } from './components/nav';
import { Footer } from './components/footer';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#09090b]">
      <Nav />
      <main className="max-w-6xl mx-auto my-12">{children}</main>
      <Footer />
    </div>
  );
}
