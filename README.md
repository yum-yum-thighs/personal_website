# Personal website

Art, experiments, and a diary.

[Visit the website](https://yum-yum-thighs.github.io/personal_website/)

For adding artwork, videos, or project links, see [WORKFLOW.md](WORKFLOW.md).

Local preview: `python -m http.server 8000`

## Signature and experiments

The signature starts in cyan and magenta, then reveals a crop of the [Planck cosmic microwave background map](https://science.nasa.gov/photojournal/best-map-ever-of-the-universe/) (ESA and the Planck Collaboration), then plays the forward sections of the local cosmology film. The first view follows structure formation. The second zooms into a cluster, with a change of camera scale. The colours are illustrative. Simulation footage by [V. Springel et al. (Virgo Consortium), Max Planck Institute for Astrophysics](https://wwwmpa.mpa-garching.mpg.de/galform/data_vis/).

The opening click starts the supplied 3:12 stereo loop of The Chamber of Celestial Peace. The portfolio pages share a player with Opus and MP3 playback formats and a saved mute preference. Fluidity is silent.

Select the signature to open Cradle. Use 1–6 to change experiments or Esc to return. Each experiment also has a direct link from `#experiment-1` through `#experiment-6`.

Cradle shows the angle, angular velocity and angular momentum about the pivot for each letter. Choose a letter to pin the equations to it. Auto follows the held letter or the one carrying the most energy. The cyan and magenta traces show the kinetic and potential energy of all seven pendulums over four seconds. The equations describe free motion between impacts. The tiles represent point masses on identical pendulums. The contact model is one-dimensional and elastic between free bobs, with weak damping during the swing. Dragging sets a new release position.

In Current, drag the probe or use arrow keys to move it 44 mm above the wire. Hold Shift for 1 mm steps. In the physical coordinate system, x points right, y up and z toward the viewer. The view projects depth slightly to the left. The toggle shows contours of the signed z component on the probe plane at ±5, ±10 and ±20 μT.

The model sums [Biot–Savart contributions](https://openstax.org/books/university-physics-volume-2/pages/12-1-the-biot-savart-law) analytically over the straight segments of a closed filament. Crossings are insulated. The idealized return path is 3 m below the origin, with vertical leads at x = ±4 m. Lines follow the three-dimensional field numerically. The induction readout uses −∂A/∂t for a spatially uniform current with a 0.2 s response time. It omits electrostatic surface charges, radiation and propagation delays. Pulses illustrate conventional current direction, not particle speeds.

Time uses [constant proper acceleration](https://math.ucr.edu/home/baez/physics/Relativity/SR/Rocket/rocket.html) until each craft reaches its commanded speed, then coasts. Commands are applied at the selected Earth-frame time. The seven markers share a linear ruler in light-years that expands with elapsed time. The dashed line follows a light pulse from launch. Marker widths illustrate the instantaneous factor 1/γ, with a one-pixel visibility floor. Their rest widths are symbolic.

The onboard clock integrates dτ = dt/γ. Clock lag is t − τ. In signal mode the white dots locate the transmission events, and the received readings use the emission time satisfying t = t_emit + x(t_emit)/c. The speeds, distances and magenta markers always refer to the current Earth-frame instant. The model assumes flat spacetime and an inertial Earth.

Run `node scripts/check-physics.cjs` to test pendulum motion and impacts, electromagnetism, time dilation, gas statistics, elastic collisions, gravitational light paths and spatial geometry.

In Gas, the dots that form the letters are the same helium atoms that move and collide after release. Their initial positions are arranged for the camera. Collisions use an effective hard-sphere diameter. Pressure and thermal entropy are equilibrium ideal-gas estimates. The separate occupancy readout counts [spatial arrangements](https://www.astro.sunysb.edu/lattimer/PHY521/stat.pdf) in 512 equal cells using k_B ln(N! / ∏ nᵢ!). Point at a bar in the speed histogram to highlight the atoms in that 100 m/s interval. On a keyboard, focus the graph and use the left and right arrows. Escape clears the selection.

Cat is an animated outline. In Gravity, the visible accretion disk is projected using light rays around a non-rotating black hole. Its inner and outer edges lie at 6 and 22 GM/c². Both direct and secondary images of the disk are drawn. The highlighted circle marks the [critical impact parameter](https://link.springer.com/article/10.1140/epjc/s10052-025-14302-x) of 3√3 GM/c² for a distant observer. The event horizon is at Schwarzschild radius 2 GM/c². The palette, brightness, collapse and falling particles are illustrative.

The cyan grid is a separate diagram of the exterior equatorial plane at constant Schwarzschild time. It uses [Flamm’s paraboloid](https://www.nature.com/articles/s41598-024-69871-w#Equ11), with height z = 2√(rₛ(r − rₛ)) for r ≥ rₛ. Equal radial steps on the original grid represent equal proper distances along the surface. The height helps show spatial curvature. It is an extra drawing dimension, invisible to an observer. The diagram uses its own viewing angle to keep the grid legible behind the disk. During formation the animation interpolates between static geometries.

The Gravity renderer lives in `js/gravity.js`. It keeps a stationary layer for the grid and disk when the view settles. The moving light trails and injected matter are drawn every frame.

Art uses softened Newtonian attraction and fixed time steps. Tiles have masses in reference units m₀. The curves show equal potential and the cross marks the centre of mass. A gentle drop sets a tangential velocity relative to the existing group. This gives a circular orbit for two isolated bodies. A flick sets the release velocity directly. Collisions and wall bounces dissipate energy.

Under Physics, the cannons use vacuum trajectories with g = 9.81 m/s² at seven times normal speed. The preview includes fixed obstacles and resting balls. Bounces are inelastic, and the sign movement and icon rotations are decorative. The project cannon opens Orbit Lab and Fluidity. Fluidity includes three interactive experiments on pipe flow, buoyancy and viscous flow.

Run `python scripts/check-portfolio.py` before publishing to check local asset paths, the Art catalog and the offline Physics links.
