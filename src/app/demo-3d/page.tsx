import Demo3D from "@/components/Demo3D";

export const metadata = {
  title: "KANTADO 3D · Simulación del restaurante",
  description: "Clientes, quiosco, cocina, recogida y caja funcionando en una simulación 3D automática.",
};

export default function Demo3DPage() {
  return <main className="demo3d-main"><Demo3D /></main>;
}
