# Sound credits

All bundled clips are Creative Commons CC0 / public domain. Files were trimmed, converted to mono MP3, and normalized for the game. No CC-BY packs are included.

## Kenney — Sci-Fi Sounds 1.0

- License: CC0 1.0, http://creativecommons.org/publicdomain/zero/1.0/
- Source: https://opengameart.org/content/sci-fi-sounds (Kenney, www.kenney.nl)
- Pack license file confirms CC0.
- Used files:
  - `laserSmall_000.ogg` → `sfx/gun_plasma.mp3`
  - `laserLarge_000.ogg` → `sfx/gun_rail.mp3`
  - `impactMetal_000.ogg` → `sfx/casing.mp3`
  - `impactMetal_002.ogg` → `sfx/foot_metal.mp3`
  - `doorOpen_001.ogg` → `sfx/hatch.mp3`
  - `slime_001.ogg` → `sfx/wet.mp3`
  - `spaceEngineLow_002.ogg` → `sfx/amb_drone.mp3`
  - `computerNoise_001.ogg` → `sfx/computer.mp3`
  - `forceField_000.ogg` → `sfx/force.mp3`

## Internet Archive — public-domain sound libraries

Each item below is marked CC0 1.0 on its archive.org metadata (`licenseurl` https://creativecommons.org/publicdomain/zero/1.0/ or http://creativecommons.org/publicdomain/zero/1.0/).

| Game file | Archive item | Original file |
| --- | --- | --- |
| `sfx/gun_pistol.mp3` | [GOLD TAPE: 35 Gun Shots](https://archive.org/details/GOLD_TAPE_35_Gun_Shots) | G35-02-Pistol Shots.mp3 |
| `sfx/gun_shotgun.mp3` | GOLD TAPE: 35 Gun Shots | G35-03-Shotgun Blasts.mp3 |
| `sfx/gun_rifle.mp3` | GOLD TAPE: 35 Gun Shots | G35-08a-Single Rifle Shot.mp3 |
| `sfx/gun_click.mp3` | GOLD TAPE: 35 Gun Shots | G35-04-Gun Click.mp3 |
| `sfx/shot_reload.mp3` | GOLD TAPE: 35 Gun Shots | G35-11-Shotgun with Reload.mp3 |
| `sfx/gun_burst.mp3` | GOLD TAPE: 35 Gun Shots | G35-05-Fast Gun Shots.mp3 |
| `sfx/gun_pistol_b.mp3` | [357mag.wav](https://archive.org/details/357mag_wav) | 357mag.mp3 |
| `sfx/creak.mp3` | [GOLD TAPE: 27 Creaks](https://archive.org/details/GOLD_TAPE_27_Creaks) | G27-02-Metal Squeak.mp3 |
| `sfx/groan.mp3` | GOLD TAPE: 27 Creaks | G27-03-Metallic Crank.mp3 |
| `sfx/growl.mp3` | [Jaguar Growl](https://archive.org/details/JaguarGrowl) | JustJaguarGrowl.mp3 |
| `sfx/beast.mp3` | [SSE Library: CREATURES](https://archive.org/details/SSE_Library_CREATURES) | CREABeast_Mythical beast groans and screams |
| `sfx/monster.mp3` | SSE Library: CREATURES | CREAMnstr_Monster Growls and roars |
| `sfx/breath.mp3` | SSE Library: CREATURES | CREAHmn-WEREWOLF_Werewolf heavy breathing and growling |
| `sfx/whisper.mp3` | SSE Library: CREATURES | CREAHmn_Mutant whispering |
| `sfx/shriek.mp3` | SSE Library: CREATURES | CREAMnstr_Half grown monster screaming |
| `sfx/scream.mp3` | [SSE Library: VOICES](https://archive.org/details/SSE_Library_VOICES) | VOXScrm_Woman screams |
| `sfx/scream_m.mp3` | SSE Library: VOICES | VOXScrm_Male scream |
| `sfx/amb_wind.mp3` | [GOLD TAPE: 55 56 Weather Wind](https://archive.org/details/GOLD_TAPE_55_56_Weather-Wind) | G55-06-Desolate Wind.mp3 |
| `sfx/amb_howl.mp3` | GOLD TAPE: 55 56 Weather Wind | G55-07-Howling wind.mp3 |
| `sfx/amb_station.mp3` | [GOLD TAPE: 16 17 18 Ambience](https://archive.org/details/GOLD_TAPE_16_17_18_Ambience) | G16-08-Large Factory Ambience.mp3 |
| `sfx/amb_night.mp3` | GOLD TAPE: 16 17 18 Ambience | G16-07-Crickets Near and Far.mp3 |
| `sfx/door.mp3` | [SSE Library: DOORS](https://archive.org/details/SSE_Library_DOORS) | DOORMetl_Elevator doors or large metal cabinet |
| `sfx/latch.mp3` | SSE Library: DOORS | DOORHdwr_Short door latch |
| `sfx/vent.mp3` | [SSE Library: AIR](https://archive.org/details/SSE_Library_AIR) | AIRHiss_Air nozzle spraying |
| `sfx/growl_low.mp3` | [GOLD TAPE: 12 Animals](https://archive.org/details/GOLD_TAPE_12_Animals) | G12-01-Alligator Growl.mp3 |
| `sfx/bats.mp3` | GOLD TAPE: 12 Animals | G12-02-Bats Chirping.mp3 |
| `sfx/foot_dirt.mp3` | [SSE Library: FOOTSTEPS](https://archive.org/details/SSE_Library_FOOTSTEPS) | FEETHmn_Movement and footsteps on dirt trail |

## Synthesis

WebAudio oscillators and noise bursts still fill gaps: UI fallback, heartbeat, dry-fire fallback, and the low station rumble under the recorded beds. Those are generated in `js/audio.js` and are not third-party recordings.
