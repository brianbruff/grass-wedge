/** Bars and line in a 120 x 64 box, as percentages of the target pre-grazing yield. */
function Sketch({ covers }: { covers: number[] }) {
  const w = 120 / covers.length
  return (
    <svg viewBox="0 0 120 66" className="sketch" aria-hidden="true">
      {covers.map((c, i) => {
        const target = 90 - (83 * i) / (covers.length - 1)
        const y = (v: number) => 66 - v * 0.52
        return (
          <g key={i}>
            <rect x={i * w + 0.75} width={w - 1.5} y={y(c)} height={66 - y(c)} className="grass" />
            {c > target && <rect x={i * w + 0.75} width={w - 1.5} y={y(c)} height={y(target) - y(c)} className="grass-over" />}
          </g>
        )
      })}
      <path d={`M${w / 2} ${66 - 90 * 0.52}L${120 - w / 2} ${66 - 7 * 0.52}`} className="fence-edge" />
      <path d={`M${w / 2} ${66 - 90 * 0.52}L${120 - w / 2} ${66 - 7 * 0.52}`} className="fence-tape" />
    </svg>
  )
}

export function GuideView() {
  return (
    <div className="page guide">
      <h1>How a grass wedge works</h1>
      <p className="lead">
        Cows graze one paddock while the rest regrow. On any day some paddocks are ready, some are halfway and one has just
        been eaten. Stand them in order, tallest first, and they make a wedge.
      </p>

      <h2>Measure the grass</h2>
      <p>
        Walk every paddock once a week and work out its cover: the kilos of dry matter on each hectare, not counting the last
        4 cm that cows leave behind. A plate meter gives a height, and each cm above 4 is worth 250 kg. So 8.8 cm is
        1,200 kg DM/ha. You can also cut and weigh a half-metre square, or judge by eye once you have practised.
      </p>

      <h2>Draw the line</h2>
      <p>The line shows what each paddock should have for the herd to be fed all the way round. It starts at:</p>
      <p className="formula">cows per hectare × grass each eats a day × days between grazings + grass left behind</p>
      <p>
        At 3.5 cows a hectare, 17 kg each, 21 days and 100 kg left behind, that is 1,350 kg DM/ha. The line falls from there to
        the 100 kg left on the paddock grazed last. This app spaces paddocks by size, so a big one takes up more of the line.
      </p>

      <h2>Read the shape</h2>
      <div className="shapes">
        <div><Sketch covers={[92, 77, 66, 48, 36, 21, 8]} /><h3>On target</h3><p>The paddocks step down along the line. Keep going.</p></div>
        <div><Sketch covers={[118, 108, 92, 74, 52, 30, 8]} /><h3>Too much</h3><p>Grass stands over the line and will turn to stem. Bale the heaviest paddocks, feed less meal, or reseed.</p></div>
        <div><Sketch covers={[66, 54, 44, 34, 20, 12, 7]} /><h3>Too little</h3><p>Paddocks sit under the line, so a shortage is coming. Feed meal or silage, or graze more ground.</p></div>
      </div>

      <h2>Work out growth</h2>
      <p>
        Take a paddock that has not been grazed since the last walk. Its rise in cover, divided by the days between, is its daily
        growth. The average over all such paddocks is the farm's growth rate. If that is more than the herd eats, cover builds.
        If it is less, cover falls.
      </p>

      <h2>What this app decides for itself</h2>
      <p>
        It calls the farm on target when average cover is within 10% of the line's average. The look ahead assumes steady growth
        everywhere and a herd that always takes the tallest paddock next. Both are simplifications, so trust your own eye and your
        adviser over them.
      </p>

      <h2>Sources</h2>
      <ul className="sources">
        <li><a href="https://teagasc.ie/wp-content/uploads/2025/05/Summer_Wedge_manual_version.pdf">Teagasc: manual pasture wedge sheet</a></li>
        <li><a href="https://teagasc.ie/wp-content/uploads/2025/05/How-to-measure-grass-right.pdf">Teagasc: how to measure grass</a></li>
        <li><a href="https://teagasc.ie/wp-content/uploads/2025/05/Managing-your-grass.pdf">Teagasc: managing your grass</a></li>
        <li><a href="https://teagasc.ie/wp-content/uploads/2025/05/Grazing-Guide-Book-2011_27-48.pdf">Teagasc: grazing guide, for the growth rate</a></li>
        <li><a href="https://www.teagasc.ie/news--events/daily/dairy/dealing-with-surplus-grass-this-may.php">Teagasc: dealing with surplus grass</a></li>
        <li><a href="https://teagasc.ie/insights/increasing-grass-dry-matter-performance-in-irish-dairy-farms/">Teagasc: cover targets through the year</a></li>
      </ul>
    </div>
  )
}
