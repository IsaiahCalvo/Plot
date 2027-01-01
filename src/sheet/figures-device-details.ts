import { box, line, ring, shape, type Pen } from "./figures-kit.ts";

const PEN: Pen = { ink: "#141414", w: 1.4 };

export function deviceDetailArt(id: string, fill: string): string | null {
  const body = (d: string) => shape(PEN, d, fill);
  const stroke = (d: string) => line(PEN, d, 1.2);
  const disc = (x: number, y: number, r: number, color = "none") => ring(PEN, x, y, r, color);
  const cabinet = () => box(PEN, 5, 5, 14, 14, fill);
  switch (id) {
    case "cameraDome":
      return body("M4 16 A8 8 0 0 1 20 16 V19 H4 Z") + disc(12, 13, 2.4);
    case "cameraMiniDome":
      return disc(12, 12, 5.5, fill) + disc(12, 11, 2);
    case "cameraIrBullet":
      return body("M9 21 V9 L7 5 H17 L15 9 V21 Z") + stroke("M9 9 H15 M5 4 L3 2 M19 4 L21 2");
    case "cameraFisheye180":
      return body("M4 15 A8 8 0 0 1 20 15 Z") + disc(12, 11, 2) + stroke("M4 18 H20 M4 16 V20 M20 16 V20");
    case "cameraFisheye360":
      return disc(12, 12, 8, fill) + disc(12, 12, 4) + stroke("M12 2 V6 M12 18 V22 M2 12 H6 M18 12 H22");
    case "cameraTriple":
      return body("M12 3 L22 19 H2 Z") + stroke("M12 7 L10 10 H14 Z M7 15 L5.5 17 H8.5 Z M17 15 L15.5 17 H18.5 Z");
    case "cameraQuad":
      return body("M12 2 L22 12 L12 22 L2 12 Z") + stroke("M12 5 L10 9 H14 Z M19 12 L15 10 V14 Z M12 19 L10 15 H14 Z M5 12 L9 10 V14 Z");
    case "cameraLpr":
      return box(PEN, 7, 4, 10, 16, fill) + stroke("M7 10 H17 M9 15 H15 M9 17 H13");
    case "cameraCorner":
      return body("M4 4 H20 L4 20 Z") + disc(9, 9, 2.2);
    case "cameraDoorStation":
      return box(PEN, 7, 3, 10, 18, fill) + disc(12, 7, 1.7) + stroke("M9 11 H15 M9 13 H15") + disc(12, 17, 1.3);
    case "speakerCeiling":
      return disc(12, 12, 8, fill) + disc(12, 12, 5) + disc(12, 12, 2);
    case "speakerWall":
      return cabinet() + stroke("M8 9 H16 M8 12 H16 M8 15 H16");
    case "speakerCorridor":
      return body("M3 6 L9 9 H15 L21 6 V18 L15 15 H9 L3 18 Z") + stroke("M9 9 V15 M15 9 V15");
    case "speakerPendant":
      return stroke("M8 3 H16 M12 3 V7") + body("M9 7 H15 L19 18 H5 Z") + stroke("M7 15 H17");
    case "speakerColumn":
      return box(PEN, 8, 3, 8, 18, fill) + disc(12, 7, 1.5) + disc(12, 12, 1.5) + disc(12, 17, 1.5);
    case "speakerClock":
      return box(PEN, 3, 6, 18, 12, fill) + disc(9, 12, 3.5) + stroke("M9 9.5 V12 H11 M15 10 H18 M15 12 H18 M15 14 H18");
    case "speakerIp":
      return cabinet() + disc(12, 10, 3) + stroke("M9 16 H15 M10 16 V14 M12 16 V14 M14 16 V14");
    case "speakerSub":
      return cabinet() + disc(12, 11, 4.5) + stroke("M9 17 H15");
    case "speakerBeacon":
      return body("M7 17 L8 9 A4 4 0 0 1 16 9 L17 17 Z") + stroke("M5 20 H19 M3 7 L5 9 M21 7 L19 9 M12 2 V4");
    default:
      return null;
  }
}
