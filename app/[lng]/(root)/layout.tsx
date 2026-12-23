import Footer from "@/components/shared/footer";
import Navbar from "@/components/shared/navbar";
import { ChildProps } from "@/types";

function Layout({ children }: ChildProps) {
  return (
    <div className="h-auto w-full bg-white dark:bg-slate-950">
      <Navbar />

      <main className="pb-20 md:pb-0">{children}</main>

      <Footer />
    </div>
  );
}

export default Layout;
