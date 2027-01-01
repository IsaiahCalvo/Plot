// polylabel (ISC, Mapbox) ships no types. It returns the pole of inaccessibility:
// the inside point farthest from every edge, with that distance attached.
declare module "polylabel" {
  export default function polylabel(polygon: number[][][], precision?: number, debug?: boolean): number[] & { distance: number };
}
