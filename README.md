# Backup Planner

A small, offline inverter and battery calculator. Estimate how long a battery bank can keep your appliances running, then work backwards from a target runtime to the total amp-hours required.

**Try it.** Download the source, unzip it and open [index.html](index.html) in a modern browser. No server, installation or account is required. All calculations run on your device.

## A quick comparison

Start with the built-in example of a 12 V, 150 Ah bank, fully charged, with a 50% reserve and 90% inverter efficiency. The sample loads are illustrative. Replace them with measured values for your appliances.

| Active devices | Total AC load | Estimated runtime |
| --- | ---: | ---: |
| Two 65 W fans, four 9 W bulbs and a 12 W router | 178 W | 4 h 33 min |
| The same devices plus a 60 W laptop | 238 W | 3 h 24 min |
| One 65 W fan, four 9 W bulbs and a 12 W router | 113 W | 7 h 10 min |

1. Enter the **combined bank voltage and capacity**. Use the actual charge at the beginning of the outage and the charge you want left at the end.
2. Switch appliances on and off or edit their names, wattages and quantities. Use **Add appliance** for other loads.
3. Move your pointer along the chart, touch it or focus it and press the arrow keys to inspect estimated charge over time.
4. Set a target duration to calculate the total capacity needed at your chosen voltage. Enter the combined load power factor to estimate running VA.
5. **Save summary** downloads a plain-text plan. **Reset** restores the example after confirmation. Reloading the page also clears edits.

## Calculation

The model uses average power under a steady load. Charge and efficiency values entered as percentages are converted to fractions.

| Quantity | Calculation |
| --- | --- |
| Active AC load (W) | Sum of watts × quantity for enabled appliances |
| Usable fraction | (Initial charge % − reserve %) / 100 |
| Usable energy (Wh) | Bank V × bank Ah × usable fraction |
| Battery draw (W) | AC load / (efficiency % / 100) + additional DC draw |
| Runtime (h) | Usable energy / battery draw |
| Total capacity for target (Ah) | Battery draw × target hours / (bank V × usable fraction) |
| Apparent power (VA) | AC load / combined load power factor |

In the first example, 900 Wh are available above the reserve. A 178 W load at 90% efficiency draws about 197.78 W from the bank. Dividing 900 by 197.78 gives approximately 4 hours 33 minutes.

**Avoid counting losses twice.** Enter extra DC draw only for loads outside your efficiency figure. At zero total draw there is no finite runtime in this model. The chart ends at the selected reserve, which may be above zero.

### Limits

- Use your equipment specifications for the reserve, charge state, efficiency and load power factor. The initial values are examples.
- The model assumes constant nominal voltage and linear discharge. Capacity can vary with discharge rate, temperature, age and battery chemistry. Inverter cutoffs and wiring losses may reduce actual runtime.
- Check both watt and VA limits, as well as starting surges, separately. This is an energy estimate. It does not select equipment or determine wiring, protection or safe discharge limits.

Further reading: [Battery capacity and discharge rate](https://www.victronenergy.com/media/pg/BMV-702/en/battery-capacity-and-peukert-exponent.html) · [Example inverter specifications](https://www.victronenergy.com/media/pg/Sun_Inverter/en/technical-specifications.html).

## Development

No third-party libraries, remote fonts, trackers, saved browser data or network requests are needed. The interface loads three local assets. The math in [calculator.js](calculator.js) is independent of the browser and can also be imported with CommonJS.

With Node.js 20 or newer, run these commands from the project folder.

```sh
node --test
node bundle.mjs
```

The second command creates a portable `Backup-Planner.html` with the styles, scripts and license embedded. It can be opened offline or copied to another device as a single file.

To contribute, include a small reproducible example for changes to the model. Run the tests and check the interface at both phone and desktop widths. Please keep the offline version self-contained.

## License

[MIT](LICENSE)
