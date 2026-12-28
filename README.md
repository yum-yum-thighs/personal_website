# Personal website

Art, experiments, and a diary.

[Visit the website](https://yum-yum-thighs.github.io/personal_website/)

For adding artwork, videos, or project links, see [WORKFLOW.md](WORKFLOW.md).

Local preview: `python -m http.server 8000`

## Signature and experiments

The signature starts in cyan and magenta, then reveals a crop of the [Planck cosmic microwave background map](https://science.nasa.gov/photojournal/best-map-ever-of-the-universe/) (ESA and the Planck Collaboration), then plays the forward sections of the local cosmology film. The first view follows structure formation. The second zooms into a cluster, with a change of camera scale. The colours are illustrative. Simulation footage by [V. Springel et al. (Virgo Consortium), Max Planck Institute for Astrophysics](https://wwwmpa.mpa-garching.mpg.de/galform/data_vis/).

The opening click starts a three-minute stereo loop excerpted from [Lo-Fi Space Ambient Drone Music — 1 Hour](https://commons.wikimedia.org/wiki/File:Lo-Fi_Space_Ambient_Drone_Music_-_1_Hour.webm) by Forgotten Dawn, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The audio was trimmed, crossfaded over six seconds and encoded as Opus. The mute preference is saved on the device.

Select the signature to open Cradle. Use 1–6 to change experiments or Esc to return. Each experiment also has a direct link from `#experiment-1` through `#experiment-6`.

Cradle follows the held letter or the one carrying the most energy. The cyan and magenta traces show the kinetic and potential energy of all seven pendulums over four seconds. The equations describe free motion between impacts. Equal masses exchange angular velocities on contact.

In Current, drag the probe or use arrow keys to move it 44 mm above the wire. Hold Shift for 1 mm steps. In the physical coordinate system, x points right, y up and z toward the viewer. The view projects depth slightly to the left. The toggle shows contours of the signed z component on the probe plane at ±5, ±10 and ±20 μT.

The model sums [Biot–Savart contributions](https://openstax.org/books/university-physics-volume-2/pages/12-1-the-biot-savart-law) analytically over the straight segments of a closed filament. Crossings are insulated. The idealized return path is 3 m below the origin, with vertical leads at x = ±4 m. Lines follow the three-dimensional field numerically. The induction readout uses −∂A/∂t for a spatially uniform current with a 0.2 s response time. It omits electrostatic surface charges, radiation and propagation delays. Pulses illustrate conventional current direction, not particle speeds.

Time uses [constant proper acceleration](https://math.ucr.edu/home/baez/physics/Relativity/SR/Rocket/rocket.html) until each craft reaches its commanded speed, then coasts. Commands are applied at the selected Earth-frame time. The seven markers share a linear ruler in light-years that expands with elapsed time. The dashed line follows a light pulse from launch. Marker widths illustrate the instantaneous factor 1/γ, with a one-pixel visibility floor. Their rest widths are symbolic.

The onboard clock integrates dτ = dt/γ. Clock lag is t − τ. In signal mode the white dots locate the transmission events, and the received readings use the emission time satisfying t = t_emit + x(t_emit)/c. The speeds, distances and magenta markers always refer to the current Earth-frame instant. The model assumes flat spacetime and an inertial Earth.

Run `node scripts/check-physics.cjs` for independent numerical checks of both models.

In Gas, the dots that form the letters are the same helium atoms that move and collide after release. Their initial positions are arranged for the camera. Pressure follows the ideal gas law. The spatial entropy readout uses the occupancy of 512 cells. Point at a bar in the speed histogram to highlight the atoms in that 100 m/s interval. On a keyboard, focus the graph and use the left and right arrows. Escape clears the selection.

In Gravity, the visible accretion disk is projected using light rays around a non-rotating black hole. Its inner and outer edges lie at 6 and 22 GM/c². Both direct and once-wrapped images of the disk are drawn. The palette, collapse animation and projected grid are artistic choices.

The Gravity renderer lives in `js/gravity.js`. It keeps a stationary layer for the grid and disk when the view settles. The moving light trails and injected matter are drawn every frame.

Under Physics, the project cannon opens Orbit Lab and Fluidity. Fluidity includes three interactive experiments on pipe flow, buoyancy and viscous flow.

Run `python scripts/check-portfolio.py` before publishing to check local asset paths, the Art catalog and the offline Physics links.
