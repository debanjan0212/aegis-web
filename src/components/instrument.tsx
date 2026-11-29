// The picture on the sign-in page: the Aegis family, each product on its orbit around the war room.
// A lit dot is built. A hollow one is being built. It is a map of the family, not a status board.

const CENTER = 320;
const ORBITS = [96, 164, 232];

export const PRODUCTS = [
  { name: "Themis", what: "agent fleet", orbit: 0, angle: -38, built: true },
  { name: "Argus", what: "root cause", orbit: 0, angle: 158, built: true },
  { name: "IntentOps", what: "deploys", orbit: 1, angle: 212, built: true },
  { name: "Iris", what: "models", orbit: 1, angle: 22, built: false },
  { name: "Clio", what: "flight recorder", orbit: 1, angle: 72, built: false },
  { name: "Janus", what: "change risk", orbit: 2, angle: -72, built: false },
  { name: "Atlas", what: "paved road", orbit: 2, angle: 118, built: false },
];

function place(orbit: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return { x: CENTER + ORBITS[orbit] * Math.cos(radians), y: CENTER + ORBITS[orbit] * Math.sin(radians) };
}

export function Instrument() {
  return (
    <svg
      className="instrument"
      viewBox="0 0 640 640"
      role="img"
      aria-label="The Aegis family. Built: the Aegis war room, Themis, Argus and IntentOps. Being built: Iris, Clio, Janus and Atlas."
    >
      <g className="arrive">
        <circle className="band turn" cx={CENTER} cy={CENTER} r={ORBITS[2] + 58} />
        <circle className="ticks turn back" cx={CENTER} cy={CENTER} r={ORBITS[1] + 36} />
        {ORBITS.map((radius) => (
          <circle key={radius} className="orbit" cx={CENTER} cy={CENTER} r={radius} />
        ))}

        <circle className="core-ring" cx={CENTER} cy={CENTER} r="30" />
        <circle className="core" cx={CENTER} cy={CENTER} r="7" />
        <text x={CENTER} y={CENTER + 54} textAnchor="middle">
          Aegis
        </text>
        <text className="what" x={CENTER} y={CENTER + 70} textAnchor="middle">
          war room
        </text>

        {PRODUCTS.map((product) => {
          const { x, y } = place(product.orbit, product.angle);
          const left = x < CENTER;
          return (
            <g key={product.name}>
              <circle className={product.built ? "station" : "station planned"} cx={x} cy={y} r="5.5" />
              <text
                className={product.built ? undefined : "planned-name"}
                x={x + (left ? -14 : 14)}
                y={y + 1}
                textAnchor={left ? "end" : "start"}
              >
                {product.name}
              </text>
              <text className="what" x={x + (left ? -14 : 14)} y={y + 16} textAnchor={left ? "end" : "start"}>
                {product.what}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
