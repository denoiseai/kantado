import Demo3DLoader from "@/components/Demo3DLoader";

export const metadata = {
  title: "KANTADO 3D · Simulación del restaurante",
  description: "Clientes, quiosco, cocina, recogida y caja funcionando en una simulación 3D automática.",
};

export default function Demo3DPage() {
  return <main className="demo3d-main"><Demo3DLoader /></main>;
}
