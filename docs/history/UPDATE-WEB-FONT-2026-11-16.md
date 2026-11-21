# Match web typography to the APK

The APK's bundled Inter regular, medium and semibold faces now form one shared typography definition. Web text has a system sans-serif fallback if a font cannot load; native family names remain identical.

Progress chart values, dates and axes and the workout heart-rate chart labels now explicitly use Inter. Previously these SVG labels omitted a family and Chrome rendered a serif fallback despite the main app's Inter font files loading successfully. Inputs, birthday field, navigation and headings use the shared family definitions. Existing sizes, layout, authentication and fitness records are preserved.

Typecheck, lint and the existing eleven-improvement browser flows passed. A focused browser check uses Chrome's actual rendered-glyph font information, rather than just download status: Inter Regular, Medium and SemiBold were verified for charts, headings, body text and profile inputs at 390, 768 and 1440px. Screenshots were reviewed with isolated sample data. No APK build is needed for this web typography update.

Final review also corrected a first-install update prompt: only a genuinely waiting replacement worker is offered, and an activated/redundant worker is cleared from the notice. Update/recovery browser checks verify this alongside editing protection and saved-record preservation.

Build cache: `form-fuel-shell-bb7542502065b363`. Deployment result: `.artifacts/pwa-inter-font-deployment.json`.
