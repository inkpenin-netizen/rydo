import 'package:flutter/material.dart';

import '../../core/app_palette.dart';
import '../../core/captain_locale.dart';
import '../../core/widgets/welcome_layout.dart';

class LanguageScreen extends StatefulWidget {
  const LanguageScreen({super.key, this.nextRoute});

  final String? nextRoute;

  @override
  State<LanguageScreen> createState() => _LanguageScreenState();
}

class _LanguageScreenState extends State<LanguageScreen> {
  Locale? _choice;

  @override
  Widget build(BuildContext context) {
    final locale = _choice ?? Localizations.localeOf(context);
    return WelcomeLayout(
      children: [
        const WelcomeTitle('Choose your language'),
        for (final entry in captainLanguages.entries)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Semantics(
              selected: entry.key == locale,
              child: TextButton(
                style: TextButton.styleFrom(
                  minimumSize: const Size(136, 48),
                  shape: const RoundedRectangleBorder(),
                  foregroundColor: AppPalette.ink,
                  textStyle: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                onPressed: () => setState(() => _choice = entry.key),
                child: Container(
                  width: 124,
                  padding: const EdgeInsets.only(bottom: 8),
                  decoration: BoxDecoration(
                    border: Border(
                      bottom: BorderSide(
                        color: entry.key == locale
                            ? welcomeTeal
                            : Colors.transparent,
                        width: 2,
                      ),
                    ),
                  ),
                  child: Text(entry.value, textAlign: TextAlign.center),
                ),
              ),
            ),
          ),
        const SizedBox(height: 44),
        WelcomeButton(
          'Continue',
          onPressed: () {
            CaptainLocale.of(context).value = locale;
            final navigator = Navigator.of(context);
            if (widget.nextRoute case final route?) {
              navigator.pushReplacementNamed(route);
            } else {
              navigator.pop();
            }
          },
        ),
      ],
    );
  }
}

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  void _open(BuildContext context, String route) => Navigator.of(
    context,
  ).push(welcomeRoute<void>(builder: (_) => LanguageScreen(nextRoute: route)));

  @override
  Widget build(BuildContext context) => WelcomeLayout(
    landing: true,
    children: [
      const Text(
        'rydo',
        style: TextStyle(
          fontFamily: 'Pacifico',
          color: AppPalette.cyan,
          fontSize: 48,
        ),
      ),
      const SizedBox(height: 6),
      const CaptainText(
        'Deliver. with. confidence.',
        textAlign: TextAlign.center,
      ),
      const SizedBox(height: 32),
      WelcomeButton(
        'Sign Up',
        outlined: true,
        onPressed: () => _open(context, '/new-rider'),
      ),
      const SizedBox(height: 12),
      WelcomeButton('Login', onPressed: () => _open(context, '/login')),
    ],
  );
}
