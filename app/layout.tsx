import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/source-serif-4/index.css";
import "./styles.css";
import "./workspace.css";
export const metadata = {
  title: "Lastro | Triagem documental",
  description: "Organize e confira casos jurídicos e documentos neste navegador.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
