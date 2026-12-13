export const nb: Record<string, string> = {
  'Choose how the app looks.': 'Velg hvordan appen skal se ut.',
  Appearance: 'Utseende',
  Calibration: 'Kalibrering',
  Camera: 'Kamera',
  Controls: 'Kontroller',
  'Object Detection': 'Objektdeteksjon',
  General: 'Generelt',
  Model: 'Modell',
  Power: 'Effekt',
  'Clear binding': 'Fjern binding',
  View: 'Visning',
  'Axis {index}': 'Akse {index}',
  'Button {index}': 'Knapp {index}',
  Current: 'Nå',
  'Press Escape to cancel.': 'Trykk på Esc for å avbryte.',
  Max: 'Maks',
  'Move a control...': 'Beveg en kontroll …',
  'Press a key...': 'Trykk på en tast …',
  Unbound: 'Ikke tilordnet',
  'Auto stabilization': 'Automatisk stabilisering',
  'Object detection': 'Objektdeteksjon',
  Other: 'Annet',
  Pitch: 'Stamp',
  Stabilization: 'Stabilisering',
  Surge: 'Langskips',
  Sway: 'Tverrskips',
  Yaw: 'Gir',
  Presets: 'Forhåndsinnstillinger',
  'Reset allocation': 'Tilbakestill fordeling',
  'Set all allocation values to 0': 'Sett alle fordelingsverdier til 0',
  'Thruster {identifier}': 'Thruster {identifier}',
  'Add vector': 'Legg til vektor',
  'Nullspace vectors are ways to activate the thrusters without causing movement or rotation. Add nullspace vectors here, and the ROV will use nullspace movement to avoid thruster deadzones, which reduces oscillations due to deadzones when the ROV stands still. Each row holds eight values, one per thruster. Add rows as needed; values must be 0 or outside the -0.2 to 0.2. Deadzone avoidance is disabled when no nullspace vectors are present, and automatically enabled when at least one vector is added.':
    'Nullromsvektorer lar thrusterne arbeide uten at ROV-en flytter eller dreier seg. Det hjelper ROV-en med å unngå dødsoner og holde seg rolig når den står stille. Hver rad inneholder åtte verdier, én per thruster. Bruk 0 eller verdier med absoluttverdi på minst 0,2. Funksjonen slås på når du legger til en vektor og av når du fjerner den siste.',
  'No nullspace vectors. Add vectors to enable deadzone avoidance.':
    'Ingen nullromsvektorer. Legg til vektorer for å unngå dødsoner.',
  Cancel: 'Avbryt',
  'Generating nullspace vectors from the thrust allocation matrix will delete all currently saved nullspace vectors. Are you sure you want to proceed?':
    'Hvis du beregner nullromsvektorer fra fordelingsmatrisen, erstattes alle lagrede nullromsvektorer. Vil du fortsette?',
  Proceed: 'Fortsett',
  'Replace nullspace vectors?': 'Erstatte nullromsvektorer?',
  'Generate nullspace vectors from thrust allocation matrix':
    'Beregn nullromsvektorer fra fordelingsmatrisen',
  'Remove vector': 'Fjern vektor',
  'Deadzone avoidance vector {index}': 'Vektor {index} for å unngå dødsoner',
  'Deadzone Avoidance': 'Unngå dødsoner',
  'Calibrate the thrusters of the ROV.': 'Kalibrer thrusterne på ROV-en.',
  'Action 1': 'Handling 1',
  'Thrusters to activate for action 1 (custom or auxiliary function).':
    'Thrustere som aktiveres for handling 1.',
  'Action 2': 'Handling 2',
  'Thrusters to activate for action 2 (custom or auxiliary function).':
    'Thrustere som aktiveres for handling 2.',
  'Configure how each thruster responds to movement inputs. Each row represents a movement direction. Assign values to indicate which thrusters should activate: positive values produce forward thrust, negative values produce reverse thrust, and 0 disables the thruster.':
    'Velg hvordan hver thruster skal reagere på styrekommandoer. Hver rad tilsvarer én bevegelsesretning. Positive verdier gir skyvekraft fremover, negative verdier gir skyvekraft bakover, og 0 slår av thrusteren.',
  Heave: 'Hiv',
  'Thrusters to activate to move down (deeper)': 'Thrustere som brukes til å gå dypere',
  Identifier: 'Nummer',
  'The number shown next to the thruster on the thruster chart.':
    'Nummeret ved siden av thrusteren i oversikten.',
  'Thrusters to activate to pitch up (nose up)': 'Thrustere som løfter fronten',
  Roll: 'Rull',
  'Thrusters to activate to roll right (left side lifted)':
    'Thrustere som ruller ROV-en til høyre og løfter venstre side',
  'Thrusters to activate to move forward': 'Thrustere som driver ROV-en fremover',
  'Thrusters to activate to move right': 'Thrustere som flytter ROV-en mot høyre',
  'Thruster allocation': 'Fordeling av skyvekraft',
  'Thrusters to activate to yaw right (nose right)': 'Thrustere som dreier fronten mot høyre',
  "Configure each thruster connected to your ROV. For each pin, click 'Test' to spin the motor, then match it to your thruster chart and enter its number under 'Identifier'. Finally, check the spin direction and set it to 'Normal' if it matches your chart, or 'Reversed' if not.":
    'Trykk på «Test» for hver pinne for å se hvilken motor som går. Finn motoren i oversikten og angi nummeret. Velg normal dreieretning hvis den samsvarer med oversikten, eller motsatt dreieretning hvis den går den andre veien.',
  Pin: 'Pinne',
  'The general purpose pin on the microcontroller unit that the thruster is connected to.':
    'Pinnen på mikrokontrolleren som thrusteren er koblet til.',
  RPM: 'o/min',
  'The revolutions per minute of the thruster.': 'Thrusterens omdreininger per minutt.',
  'DShot telemetry signal quality. Shows the percentage of valid packets over a 600ms window. 100% is perfect; a dash means no recent quality report.':
    'Andelen gyldige DShot-pakker de siste 600 ms. 100 % betyr at alle pakkene var gyldige. En strek betyr at det mangler ferske målinger.',
  'Spin direction': 'Dreieretning',
  Reversed: 'Motsatt',
  'What direction the motor spins by default when pressing test button.':
    'Retningen motoren dreier når du trykker på testknappen.',
  'Spins the thruster slowly in the specified direction on the specified pin.':
    'Kjører thrusteren langsomt i angitt retning på den valgte pinnen.',
  'Thruster pin setup': 'Pinneoppsett for thrustere',
  'Thruster tests are unavailable while the MCU is connecting or applying the thruster protocol.':
    'Testene er utilgjengelige mens mikrokontrolleren kobler til eller tar i bruk thrusterprotokollen.',
  'Automatically picks a bitrate that balances picture quality with smooth playback for your resolution and frame rate. Turn off to set it yourself.':
    'Velger automatisk en bithastighet som balanserer bildekvalitet og jevn avspilling ved valgt oppløsning og bildefrekvens. Slå av for å velge selv.',
  'Automatic bitrate': 'Automatisk bithastighet',
  Auto: 'Automatisk',
  Cloudy: 'Overskyet',
  Daylight: 'Dagslys',
  'Adjusts colour tones to match the lighting. Auto works well in most conditions.':
    'Tilpasser fargetonene til lyset. Automatisk fungerer godt under de fleste forhold.',
  Fluorescent: 'Lysstoffrør',
  Incandescent: 'Glødelampe',
  Indoor: 'Innendørs',
  'White balance': 'Hvitbalanse',
  Tungsten: 'Wolfram',
  'How much data the video uses. Higher values look sharper but need a better connection to stay smooth.':
    'Datamengden videoen bruker. Høyere verdier gir skarpere bilder, men krever bedre forbindelse for jevn avspilling.',
  Bitrate: 'Bithastighet',
  'Fine-tune how bright the image looks.': 'Finjuster hvor lyst bildet er.',
  Brightness: 'Lysstyrke',
  'Adjusts the difference between light and dark areas of the image.':
    'Juster forskjellen mellom lyse og mørke områder i bildet.',
  Contrast: 'Kontrast',
  'Zooms in slightly at lower resolutions to allow a higher frame rate, at the cost of a narrower view.':
    'Zoomer litt inn ved lavere oppløsning. Dette gir høyere bildefrekvens og et smalere synsfelt.',
  'Crop FOV': 'Beskjær synsfelt',
  Fast: 'Rask',
  'High quality': 'Høy kvalitet',
  'Colour denoise off': 'Fargestøyreduksjon av',
  'Reduces graininess in low light, at the cost of some fine detail.':
    'Reduserer støy i svakt lys, men kan fjerne fine detaljer.',
  Off: 'Av',
  Denoise: 'Støyreduksjon',
  'Brightens or darkens the image if it looks too dark or washed out.':
    'Lysne eller mørkne bildet hvis det ser for mørkt eller utvasket ut.',
  'Exposure compensation': 'Eksponeringskompensasjon',
  'How smooth the video looks. Use 20 or 30 fps and lower the resolution to reduce bandwidth; higher frame rates and resolutions use more bandwidth.':
    'Bestemmer hvor jevn videoen blir. Bruk 20 eller 30 bilder per sekund og senk oppløsningen for å spare båndbredde. Høyere bildefrekvens og oppløsning krever mer båndbredde.',
  'Frame rate': 'Bildefrekvens',
  'Mirror the image horizontally.': 'Speil bildet vannrett.',
  'Horizontal flip': 'Speil vannrett',
  'Adjustments applied to the camera image.': 'Justeringer av kamerabildet.',
  Image: 'Bilde',
  'How quickly the video recovers after a signal drop. Lower values recover faster but use more bandwidth.':
    'Hvor raskt videoen kommer tilbake etter signalbrudd. Lavere verdier gir raskere gjenoppretting og bruker mer båndbredde.',
  'Keyframe interval': 'Intervall mellom nøkkelbilder',
  'Leave this on the default unless you need to allow higher combinations of resolution and frame rate.':
    'Bruk standardverdien med mindre du trenger høyere oppløsning eller bildefrekvens.',
  'H.264 level': 'H.264-nivå',
  'Adjust the camera and video stream. Changes take effect right away.':
    'Juster kameraet og videostrømmen. Endringene trer i kraft med en gang.',
  'Baseline gives the lowest lag. Main and High look better at the same bitrate but may add a little lag.':
    'Baseline gir minst forsinkelse. Main og High gir bedre bilde ved samme bithastighet, men kan øke forsinkelsen litt.',
  'H.264 profile': 'H.264-profil',
  'How detailed the video looks. Higher resolutions show more detail but use more bandwidth and may increase lag.':
    'Høyere oppløsning viser flere detaljer, men krever mer båndbredde og kan gi større forsinkelse.',
  'High (1280 × 960)': 'Høy (1280 × 960)',
  'Low (640 × 480)': 'Lav (640 × 480)',
  'Lowest (320 × 240)': 'Lavest (320 × 240)',
  'Max (1440 × 1080)': 'Maks (1440 × 1080)',
  Resolution: 'Oppløsning',
  'Rotate the image to match how the camera is mounted.':
    'Roter bildet etter hvordan kameraet er montert.',
  'None (0°)': 'Ingen (0°)',
  Rotation: 'Rotasjon',
  'Adjusts how vivid the colours look.': 'Juster hvor sterke fargene er.',
  Saturation: 'Fargemetning',
  'Adjusts how sharp edges and detail look. Very high values can look unnatural.':
    'Juster skarpheten på kanter og detaljer. Svært høye verdier kan se unaturlige ut.',
  Sharpness: 'Skarphet',
  'Settings for the live video feed from the ROV.':
    'Innstillinger for direktesendt video fra ROV-en.',
  Stream: 'Videostrøm',
  'Mirror the image vertically.': 'Speil bildet loddrett.',
  'Vertical flip': 'Speil loddrett',
  'Available actions': 'Tilgjengelige handlinger',
  'Choose bindings for actions installed on this ROV. Configure their behavior in Custom actions.':
    'Velg bindinger for handlingene på denne ROV-en. Endre virkemåten under egendefinerte handlinger.',
  'Connect to a ROV with installed actions to choose bindings.':
    'Koble til en ROV med installerte handlinger for å velge bindinger.',
  Vehicle: 'Farkost',
  Settings: 'Innstillinger',
  'Choose how you pilot the ROV. Every input works at once, so you can switch between them mid-dive.':
    'Velg hvordan du vil styre ROV-en. Alle inndatametodene virker samtidig, så du kan bytte underveis i dykket.',
  'touch controller gamepad joystick keyboard keys bindings':
    'berøring kontroller håndkontroller joystick styrespak tastatur taster bindinger',
  Controller: 'Håndkontroller',
  Keyboard: 'Tastatur',
  Touch: 'Berøring',
  'Delete {name}': 'Slett {name}',
  'Download and manage CSV files recorded on this ROV.':
    'Last ned og administrer CSV-filer fra denne ROV-en.',
  'Download {name}': 'Last ned {name}',
  'CSV logging': 'CSV-logging',
  'Custom actions': 'Egendefinerte handlinger',
  'Select and connect a controller to assign this custom action.':
    'Velg og koble til en håndkontroller for å tilordne denne handlingen.',
  'Minimum confidence': 'Minste sannsynlighet',
  'Draw boxes around detected objects on the camera stream. You can also toggle this with its keyboard or gamepad binding.':
    'Vis rammer rundt gjenkjente objekter i kamerabildet. Du kan også bruke den tilordnede tasten eller knappen for å slå funksjonen av og på.',
  'Show the class name and confidence above each box.': 'Vis navn og sikkerhet over hver ramme.',
  'Show labels': 'Vis etiketter',
  'Show the ID that follows each object between frames.':
    'Vis ID-en som følger hvert objekt fra bilde til bilde.',
  'Show track IDs': 'Vis sporings-ID',
  'Action 1 negative': 'Handling 1 negativ',
  'Action 1 positive': 'Handling 1 positiv',
  'Action 2 negative': 'Handling 2 negativ',
  'Action 2 positive': 'Handling 2 positiv',
  Actions: 'Handlinger',
  'Depth hold': 'Dybdehold',
  'Decrease desired depth': 'Reduser ønsket dybde',
  'Desired depth popup': 'Angi ønsket dybde',
  'Increase desired depth': 'Øk ønsket dybde',
  'Heave down': 'Ned',
  'Heave up': 'Opp',
  'Please connect a controller to configure the bindings.':
    'Koble til en håndkontroller for å tilordne knapper og akser.',
  'No Controller Connected': 'Ingen håndkontroller tilkoblet',
  'Connect and select your controller, then configure its bindings.':
    'Koble til og velg håndkontrolleren før du tilordner knapper og akser.',
  Record: 'Ta opp',
  'Roll left': 'Rull mot venstre',
  'Roll right': 'Rull mot høyre',
  'Select a controller': 'Velg håndkontroller',
  'Select a controller to edit bindings.': 'Velg en håndkontroller for å redigere bindinger.',
  'The selected controller is not connected. Reconnect it to capture input.':
    'Den valgte håndkontrolleren er frakoblet. Koble den til igjen for å registrere inndata.',
  '{axes} axes · {buttons} buttons · {bound} bindings assigned':
    '{axes} akser · {buttons} knapper · {bound} bindinger',
  'Set up your controller': 'Sett opp håndkontrolleren',
  'Move that control to its maximum for half a second. A full bar confirms the saved binding.':
    'Hold kontrollen i ytterstilling i et halvt sekund. En full søyle bekrefter bindingen.',
  'Choose a binding below with the controller at rest.':
    'La håndkontrolleren stå i ro og velg en binding nedenfor.',
  'Check Current and the range. The reset arrow restores the original binding.':
    'Kontroller nåverdien og området. Tilbakestillingspilen gjenoppretter den opprinnelige bindingen.',
  'Take photo': 'Ta bilde',
  'Export ROV configuration': 'Eksporter ROV-konfigurasjon',
  'Import ROV configuration': 'Importer ROV-konfigurasjon',
  'Backup and restore': 'Sikkerhetskopiering og gjenoppretting',
  'Select the fluid type to ensure accurate depth readings. Saltwater and freshwater have slightly different densities.':
    'Velg vanntypen for å få riktig dybde. Saltvann og ferskvann har litt forskjellig tetthet.',
  Freshwater: 'Ferskvann',
  Saltwater: 'Saltvann',
  'Select fluid type': 'Velg vanntype',
  'Fluid type': 'Vanntype',
  'Generic settings for the Manafish ROV.': 'Generelle innstillinger for Manafish.',
  'A custom name for this ROV. This name is shown in the sidebar and helps identify the ROV.':
    'Navnet vises i sidefeltet og gjør det enklere å kjenne igjen ROV-en.',
  'ROV name': 'Navn på ROV',
  'Controls the input smoothing for ROV movement. Higher values yield smoother motion but reduce responsiveness. A value of 1 means it takes 1 second to reach full power. We recommend keeping this at 0 when using a gamepad or joystick.':
    'Høyere verdier gir jevnere bevegelser og tregere respons. Ved 1 tar det ett sekund å nå full effekt. Vi anbefaler 0 ved bruk av håndkontroller eller styrespak.',
  'Smoothing factor': 'Utjevningsfaktor',
  'Connect a hardware keyboard, such as a Bluetooth keyboard or a keyboard case, to pilot with keys.':
    'Koble til et fysisk tastatur, for eksempel et Bluetooth-tastatur eller et tastaturdeksel, for å styre med taster.',
  'Configure your keyboard controls. To assign a new key, first ensure no keys are pressed, then select the keybind you want to change and press and hold the new key for at least half a second. The bar will fill to confirm the binding.':
    'Slipp alle tastene før du velger bindingen du vil endre. Hold deretter den nye tasten inne i minst et halvt sekund. Søylen fylles for å bekrefte bindingen.',
  'Pitch down': 'Vipp fronten ned',
  'Pitch up': 'Vipp fronten opp',
  'Surge backward': 'Bakover',
  'Surge forward': 'Fremover',
  'Sway left': 'Sidelengs til venstre',
  'Sway right': 'Sidelengs til høyre',
  'Yaw left': 'Drei mot venstre',
  'Yaw right': 'Drei mot høyre',
  'Filament colour': 'Filamentfarge',
  Material: 'Materiale',
  Resin: 'Harpiks',
  'Match the 3D model to how this ROV was printed. The 3D attitude indicator shows it too.':
    'Tilpass 3D-modellen til hvordan ROV-en er skrevet ut. Den samme modellen vises i 3D-indikatoren.',
  Accents: 'Detaljer',
  'Rails, clips and motor covers.': 'Skinner, klips og motordeksler.',
  Body: 'Skrog',
  'Frame, arms and end caps.': 'Ramme, armer og endelokk.',
  Propellers: 'Propeller',
  'The eight propellers.': 'De åtte propellene.',
  'Thruster holders': 'Thrusterholdere',
  'The ducts around each propeller.': 'Kanalene rundt hver propell.',
  '3D model of the ROV. Drag to turn it.': '3D-modell av ROV-en. Dra for å rotere.',
  'Reset to default': 'Bruk standardinnstillinger',
  'Could not save the model appearance to the ROV.': 'Kunne ikke lagre utseendet på ROV-en.',
  'Camera preview': 'Forhåndsvisning av kamerabildet',
  'Overlay layout canvas': 'Rutenett for instrumentoppsett',
  Layout: 'Oppsett',
  'Delete layout': 'Slett oppsett',
  'Drag to move · Arrow keys to nudge · Delete to remove':
    'Dra for å flytte · Bruk piltastene for finjustering · Trykk Delete for å fjerne',
  'Layout name': 'Navn på oppsettet',
  'New layout': 'Nytt oppsett',
  'Select a widget to see its options. Use × to remove it.':
    'Velg et instrument for å vise innstillingene. Bruk × for å fjerne det.',
  'Click a preview to add it to your camera view.':
    'Trykk på en forhåndsvisning for å legge instrumentet til i kamerabildet.',
  'Add a widget': 'Legg til instrument',
  'Reset layout': 'Tilbakestill oppsett',
  Size: 'Størrelse',
  'Widget options': 'Instrumentvalg',
  'The maximum power percentage applied to motorized attachments triggered by action buttons.':
    'Høyeste effekt i prosent for motorisert tilbehør som aktiveres med handlingsknappene.',
  'User Maximum Power (Actions)': 'Maksimal effekt for handlinger',
  'Lower to 40%': 'Senk til 40 %',
  'Keep high value': 'Behold høy verdi',
  'Setting this above 40% draws more than around 20A from the battery, which significantly reduces the number of useful charge cycles. The Manafish will still work, but the battery will wear out much faster. See the assembly guide for details.':
    'Verdier over 40 % kan trekke mer enn omtrent 20 A fra batteriet. Det reduserer antallet nyttige ladesykluser. Manafish fungerer fremdeles, men batteriet slites mye raskere. Se monteringsveiledningen for detaljer.',
  'High power can wear out the battery': 'Høy effekt kan slite ut batteriet',
  'The voltage of the battery when it is fully charged. This will show as 100% battery in the app. Leave at default value unless you change to another type of battery.':
    'Spenningen ved fulladet batteri. Dette tilsvarer 100 % i appen. Behold standardverdien med mindre du bytter batteritype.',
  'Battery Maximum Voltage': 'Høyeste batterispenning',
  'The voltage of the battery when it is fully depleted. This will show as 0% battery in the app. Leave at default value unless you change to another type of battery.':
    'Spenningen ved tomt batteri. Dette tilsvarer 0 % i appen. Behold standardverdien med mindre du bytter batteritype.',
  'Battery Minimum Voltage': 'Laveste batterispenning',
  'Configure your Manafish power and battery settings.':
    'Endre innstillinger for effekt og batteri på Manafish.',
  'The maximum power percentage the regulator can use to stabilize the ROV. Higher values allow quicker adjustments but increase the risk of overheating.':
    'Høyeste effekt i prosent som regulatoren kan bruke for å stabilisere ROV-en. Høyere verdier gir raskere regulering og øker faren for overoppheting.',
  'Regulator Maximum Power': 'Maksimal regulatoreffekt',
  'The maximum power percentage applied to the thrusters for movement. Higher values increase speed but risk overheating and shutdown. 30% is generally safe; values above 50% are riskier.':
    'Høyeste effekt i prosent som brukes til fremdrift. Høyere verdier øker farten, men også faren for overoppheting og utkobling. 30 % er vanligvis trygt. Over 50 % øker risikoen.',
  'User Maximum Power (Thrusters)': 'Maksimal effekt for thrustere',
  "These coefficients describe the ROV's movement speed in different directions. The ratios between them determine how much each thruster activates during depth hold to prevent drift.":
    'Koeffisientene beskriver farten i ulike retninger. Forholdet mellom dem bestemmer hvor mye hver thruster bidrar til å hindre avdrift under dybdehold.',
  'Direction Coefficients': 'Retningskoeffisienter',
  "In FPV mode the pitch regulator follows the pilot's view instead of stabilizing to a fixed angle.":
    'I FPV-modus følger stampregulatoren synsretningen i stedet for å holde en fast vinkel.',
  'FPV Mode': 'FPV-modus',
  'PID-regulator settings for Manafish, responsible for auto-stabilization and depth hold.':
    'Innstillinger for PID-regulatoren som styrer automatisk stabilisering og dybdehold på Manafish.',
  'Controls vertical position hold.': 'Styrer hvordan ROV-en holder dybden.',
  'Decides how fast the desired depth will change in meters per second. Setting this value too high might cause unpredictable movement.':
    'Hvor raskt ønsket dybde endres i meter per sekund. En for høy verdi kan gi uforutsigbare bevegelser.',
  'Depth Rate': 'Dybdeendring',
  Depth: 'Dybde',
  'Rotation nose up/down.': 'Vipper fronten opp eller ned.',
  'Decides how fast the desired pitch will change in degrees per second. Setting this value too high might cause unpredictable movement.':
    'Hvor raskt ønsket stampevinkel endres i grader per sekund. En for høy verdi kan gi uforutsigbare bevegelser.',
  'Pitch Rate': 'Stampehastighet',
  'Rotation around the axis passing from the middle of the front cap to rear cap.':
    'Rotasjon rundt lengdeaksen fra fremre til bakre endelokk.',
  'Decides how fast the desired roll will change in degrees per second. Setting this value too high might cause unpredictable movement.':
    'Hvor raskt ønsket rullevinkel endres i grader per sekund. En for høy verdi kan gi uforutsigbare bevegelser.',
  'Roll Rate': 'Rullehastighet',
  'Rotation nose right/left.': 'Dreier fronten mot høyre eller venstre.',
  'Decides how fast the desired yaw will change in degrees per second. Setting this value too high might cause unpredictable movement.':
    'Hvor raskt ønsket kurs endres i grader per sekund. En for høy verdi kan gi uforutsigbare bevegelser.',
  'Yaw Rate': 'Dreiehastighet',
  'Reset {section} to defaults': 'Tilbakestill {section} til standardverdiene',
  Application: 'Applikasjon',
  Automation: 'Automatisering',
  'Find a setting…': 'Finn en innstilling …',
  'No settings match. Try camera, controller or connection.':
    'Ingen innstillinger funnet. Prøv kamera eller håndkontroller.',
  'Search settings': 'Søk i innstillingene',
  'Matching settings': 'Treff i innstillingene',
  '{name} hex colour': 'Heksadesimal fargekode for {name}',
  'Pick {name}': 'Velg {name}',
  'Colour scheme': 'Fargemodus',
  '{name} copy': 'Kopi av {name}',
  'Create theme': 'Opprett tema',
  'Duplicate {name}': 'Dupliser {name}',
  'Edit {name}': 'Rediger {name}',
  Advanced: 'Avansert',
  'Close the theme editor': 'Lukk temaredigering',
  Colours: 'Farger',
  'Two colours, rest derived': 'Velg to farger, så beregnes resten',
  'Custom CSS': 'Egendefinert CSS',
  "Applied after the app's styles. It cannot load files.":
    'Brukes etter appens stiler. Kan ikke laste inn filer.',
  'Edit theme': 'Rediger tema',
  'The CSS cannot load files: remove @import and url() that point outside the app.':
    'CSS kan ikke laste inn eksterne filer. Fjern @import og url() som viser til eksterne filer.',
  '“{name}” already exists. Pick another name.': '«{name}» finnes allerede. Velg et annet navn.',
  'Name your theme first.': 'Gi temaet et navn først.',
  'Use a name of {max} characters or fewer.': 'Bruk et navn med høyst {max} tegn.',
  '“{name}” is a built-in theme. Pick another name.':
    '«{name}» er et innebygd tema. Velg et annet navn.',
  'Expand the theme editor': 'Utvid temaredigering',
  'Filter colours': 'Filtrer farger',
  'Changes preview live': 'Endringer vises fortløpende',
  'Minimise the theme editor': 'Minimer temaredigering',
  'Theme name': 'Temanavn',
  'e.g. Aurora': 'f.eks. Nordlys',
  'No matches.': 'Ingen treff.',
  'Save changes': 'Lagre endringer',
  'Export {name}': 'Eksporter {name}',
  'Export theme': 'Eksporter tema',
  'Theme files need light colours, dark colours, or both.':
    'Temafiler må inneholde lyse farger, mørke farger eller begge deler.',
  '“{role}” is not a hex colour such as #1f6f9c.':
    '«{role}» er ikke en heksadesimal fargekode som #1f6f9c.',
  'Theme colours must be an object.': 'Temafargene må være et objekt.',
  'Theme CSS must be text that loads nothing from outside the app.':
    'Temaets CSS må være tekst som ikke laster noe fra utenfor appen.',
  'The file is not valid JSON.': 'Filen inneholder ugyldig JSON.',
  'Theme files need a name of {max} characters or fewer.':
    'Temafiler må ha et navn med høyst {max} tegn.',
  'Theme files must contain a JSON object.': 'Temafiler må inneholde et JSON-objekt.',
  'The name “{name}” is taken by a built-in theme.':
    'Navnet «{name}» er i bruk av et innebygd tema.',
  'This theme file uses an unsupported version. Expected {version}.':
    'Temafilen har en versjon som ikke støttes. Forventet {version}.',
  Brand: 'Profil',
  Cockpit: 'Førerplass',
  Foundation: 'Grunnfarger',
  Sidebar: 'Sidefelt',
  'Import theme': 'Importer tema',
  'Click a theme to use it. Click its light or dark preview to use it for that mode only.':
    'Trykk på et tema for å bruke det. Velg lys eller mørk forhåndsvisning for å bruke temaet bare i den modusen.',
  Theme: 'Tema',
  Dark: 'Mørk',
  'Use dark mode': 'Bruk mørk modus',
  'Appearance mode': 'Utseendemodus',
  Light: 'Lys',
  'Use light mode': 'Bruk lys modus',
  'Follow the system appearance': 'Følg systemets utseende',
  'Remove {name}': 'Fjern {name}',
  'Remove theme': 'Fjern tema',
  'You can bring it back by importing its theme file.':
    'Du kan gjenopprette temaet ved å importere temafilen.',
  'Remove “{name}”?': 'Fjerne «{name}»?',
  Accent: 'Aksent',
  Background: 'Bakgrunn',
  Border: 'Kantlinje',
  'Cockpit background': 'Bakgrunn på førerplassen',
  Error: 'Feil',
  'Focus ring': 'Fokusmarkering',
  'Highlight surface': 'Markert flate',
  'Input border': 'Kant rundt inndatafelt',
  'Active lamp': 'Aktiv lampe',
  'Critical lamp': 'Kritisk lampe',
  'Instrument line': 'Instrumentlinje',
  'Instrument muted text': 'Dempet instrumenttekst',
  'Instrument surface': 'Instrumentflate',
  'Instrument text': 'Instrumenttekst',
  'Warning lamp': 'Varsellampe',
  'Muted text': 'Dempet tekst',
  Overlay: 'Instrumentlag',
  'Sidebar background': 'Bakgrunn i sidefelt',
  'Sidebar border': 'Kant på sidefelt',
  'Sidebar selection': 'Valgt element i sidefelt',
  'Subtle surface': 'Dempet flate',
  Success: 'Vellykket',
  Surface: 'Flate',
  Text: 'Tekst',
  Warning: 'Advarsel',
  '{name} added': '{name} lagt til',
  'Could not export the theme': 'Kunne ikke eksportere temaet',
  'Theme exported': 'Tema eksportert',
  'Could not import the theme': 'Kunne ikke importere temaet',
  'Could not save the theme': 'Kunne ikke lagre temaet',
  '{name} updated': '{name} oppdatert',
  'Use {name}': 'Bruk {name}',
  'Use {name} for dark mode': 'Bruk {name} i mørk modus',
  'Use {name} for light mode': 'Bruk {name} i lys modus',
  "Designed for 'Generative' and 'Cyberfish' setups. Requires matching your thruster pin and spin directions to the assembly guide chart.":
    'For oppsettene Generative og Cyberfish. Koblingene og dreieretningene må følge oversikten i monteringsveiledningen.',
  "Designed for the 'EVE' setup. Requires matching your thruster pin and spin directions to the assembly guide chart.":
    'For oppsettet EVE. Koblingene og dreieretningene må følge oversikten i monteringsveiledningen.',
  'A chaotic preset that makes the Manafish perform unpredictable and nonsensical movements. Use at your own risk!':
    'Et kaotisk oppsett som gir uforutsigbare bevegelser. Bruk på eget ansvar!',
  "Designed for the 'WALL-E' setup. Requires matching your thruster pin and spin directions to the assembly guide chart.":
    'For oppsettet WALL-E. Koblingene og dreieretningene må følge oversikten i monteringsveiledningen.',
  "Designed for the 'WALL-E' setup with motorized attachments on identifiers 7 and 8. Requires matching your pin and spin directions to the assembly guide chart.":
    'For WALL-E med motorisert tilbehør på nummer 7 og 8. Koblingene og dreieretningene må følge oversikten i monteringsveiledningen.',
  'WALL-E (with Actions)': 'WALL-E med handlinger',
  'Sets every thrust-allocation value to zero.':
    'Setter alle verdiene i fordelingsmatrisen til null.',
  Zero: 'Null',
  'Failed to cancel thruster test': 'Kunne ikke avbryte thrustertesten',
  'Failed to start thruster test': 'Kunne ikke starte thrustertesten',
  'Gamepad binding was not saved because its minimum and maximum values are the same. Move the control through a larger range and try again.':
    'Bindingen ble ikke lagret fordi minste og største verdi er like. Beveg kontrollen over et større område og prøv igjen.',
  'Keyboard binding not saved: the starting and ending values are the same. Press or release the key and keep it in that state until capture finishes.':
    'Bindingen ble ikke lagret fordi start- og sluttverdien er like. Hold tasten inne eller slipp den til registreringen er ferdig.',
  'No nullspace vectors found for current thrust allocation matrix':
    'Fant ingen nullromsvektorer for denne fordelingsmatrisen',
  'Failed to compute nullspace vectors': 'Kunne ikke beregne nullromsvektorer',
  Move: 'Flytt',
  Turn: 'Drei',
  'The on-screen sticks in the piloting view.': 'Styrespakene i kameravisningen.',
  'Show touch controls': 'Vis berøringskontroller',
  'Turn this off to pilot with only a controller or keyboard.':
    'Slå av for å styre med bare håndkontroller eller tastatur.',
  'Hide while the controller is connected': 'Skjul når håndkontrolleren er tilkoblet',
  'The controller chosen on the Controller tab takes over the screen while it is connected.':
    'Den valgte håndkontrolleren tar over skjermen mens den er tilkoblet.',
  'Preview of the touch controls layout': 'Forhåndsvisning av berøringskontrollene',
  Large: 'Stor',
  Medium: 'Middels',
  Small: 'Liten',
  'Swap sides': 'Bytt side',
  'Move and heave on the right, turn and roll on the left.':
    'Flytt og hev til høyre. Drei og rull til venstre.',
  'Values with magnitude less than 0.2 make the algorithm unstable, they are better off being rounded to 0':
    'Verdier med absoluttverdi under 0,2 gjør algoritmen ustabil og bør avrundes til 0.',
  'The depth rate needs to be at least 1 m/s': 'Dybdeendringen må være minst 1 m/s',
  'Frame rate is too high for this resolution and Crop FOV setting':
    'Bildefrekvensen er for høy for valgt oppløsning og synsfelt',
  'Min voltage must be less than max voltage':
    'Laveste spenning må være mindre enn høyeste spenning',
  'Must be at least 0': 'Må være minst 0',
  'Must be at most 100': 'Kan være høyst 100',
  'Must be at most 3': 'Kan være høyst 3',
  'Must be at most 360': 'Kan være høyst 360',
  'Must be a positive voltage': 'Spenningen må være positiv',
  'The turn rate needs to be at least 5°/s': 'Dreiehastigheten må være minst 5°/s',
  "Arrange this ROV's camera view and choose the instruments you want to see.":
    'Tilpass kameravisningen på ROV-en og velg hvilke instrumenter som skal vises.',
  Tools: 'Verktøy',
  'ROV address': 'ROV-adresse',
  'ROV network': 'ROV-nettverk',
  Debug: 'Feilsøking',
  Firmware: 'Fastvare',
  'SD card': 'SD-kort',
  'Connect to the ROV to edit vehicle settings.': 'Koble til ROV-en for å endre innstillingene.',
  'Decay (seconds)': 'Avtakning (sekunder)',
  Display: 'Visning',
  Icon: 'Ikon',
  Label: 'Etikett',
  Maximum: 'Maksimum',
  Source: 'Kilde',
  Unavailable: 'Utilgjengelig',
  'Reset touch controls': 'Tilbakestill berøringskontroller',
  'Clear bindings': 'Fjern bindinger',
  'Standard preset': 'Standardoppsett',
  'Reset keyboard': 'Tilbakestill tastatur',
  Language: 'Språk',
  'Apply language and reload': 'Bruk språket og last inn på nytt',
  'Browser storage is required to change the language.':
    'Nettleseren må tillate lagring for å bytte språk.',
  'Changing language reloads the simulator and ends the current dive.':
    'Når du bytter språk, lastes simulatoren på nytt og dykket avsluttes.',
  'Custom colours': 'Egendefinerte farger',
  'Confidence depends on how close the school is and how much of the frame it fills.':
    'Sannsynligheten avhenger av avstanden til fiskestimen og hvor mye av bildet den fyller.',
  'Blackbox logging': 'Ferdsskriver',
  'Record depth, attitude, power and thruster readings ten times per second. Download files before closing or reloading this tab.':
    'Logg dybde, orientering, strømforbruk og thrusterdata ti ganger i sekundet. Last ned filene før du lukker fanen eller laster siden på nytt.',
  'No CSV files yet.': 'Ingen CSV-filer ennå.',
  '{rows} rows · {columns} columns': '{rows} rader · {columns} kolonner',
  Download: 'Last ned',
  'Delete {name}?': 'Slette {name}?',
  Delete: 'Slett',
  'Saved on this device': 'Lagret på denne enheten',
  'Settings imported': 'Innstillingene er importert',
  'Skipped {count} unsupported capability widgets':
    'Hoppet over {count} instrumenter som ikke støttes',
  'Could not import these settings. Check the file and instrument types.':
    'Kunne ikke importere innstillingene. Sjekk filen og instrumenttypene.',
  'Import a simulator profile or supported settings from a Manafish backup. Hardware and network settings are ignored. Discoveries stay on this device.':
    'Importer en simulatorprofil eller innstillinger som støttes fra en Manafish-sikkerhetskopi. Maskinvare- og nettverksinnstillinger ignoreres. Funnene blir på denne enheten.',
  'Import JSON': 'Importer JSON',
  'Export JSON': 'Eksporter JSON',
  'Adjust rendering, water current and simulator shortcuts.':
    'Juster grafikk, vannstrøm og hurtigtaster i simulatoren.',
  'Track visible schools of fish in the camera feed. The simulator uses scene geometry.':
    'Følg synlige fiskestimer i kamerabildet. Simulatoren bruker posisjonene til fiskene i 3D-modellen.',
  'weather current graphics lights sound rendering tether':
    'vær strøm grafikk lys lyd gjengivelse kabel',
  'No settings found': 'Fant ingen innstillinger',
  'Simulated thruster test': 'Simulert thrustertest',
  'Test one simulated motor at a time. Drag the model to inspect the rotor. The dive stays paused.':
    'Test én simulert motor om gangen. Dra i modellen for å se rotoren. Dykket er satt på pause.',
  'Stop test': 'Stopp test',
  'Reset calibration': 'Tilbakestill kalibrering',
  'Reset regulator': 'Tilbakestill regulator',
  'Reset power': 'Tilbakestill strøminnstillinger',
  'Encoder settings apply to the next recording.': 'Koderinnstillingene gjelder fra neste opptak.',
  'This browser will use its default video format. Encoder settings depend on browser support.':
    'Nettleseren bruker sitt standard videoformat. Hvilke koderinnstillinger som støttes, avhenger av nettleseren.',
  'Reset camera': 'Tilbakestill kamera',
  'Loading settings': 'Laster innstillinger',
}
