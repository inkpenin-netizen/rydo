import 'package:flutter/material.dart';

import 'captain_translations.dart';

final captainLanguages = Map<Locale, String>.unmodifiable({
  const Locale('en'): 'English',
  const Locale('ta'): 'தமிழ்',
  const Locale('hi'): 'हिंदी',
});

class CaptainLocale extends InheritedNotifier<ValueNotifier<Locale>> {
  const CaptainLocale({
    super.key,
    required super.notifier,
    required super.child,
  });

  static ValueNotifier<Locale> of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<CaptainLocale>()!.notifier!;
}

extension CaptainTranslation on BuildContext {
  String tr(String message, [Map<String, String> values = const {}]) {
    final entry = captainTranslations[message];
    final code = Localizations.maybeLocaleOf(this)?.languageCode;
    final translated = switch (code) {
      'ta' => entry?.$1,
      'hi' => entry?.$2,
      _ => null,
    };
    final text = translated ?? message;
    if (values.isEmpty) return text;
    return text.replaceAllMapped(
      RegExp(r'\{(\w+)\}'),
      (match) => values[match[1]] ?? match[0]!,
    );
  }
}

class CaptainText extends StatelessWidget {
  const CaptainText(
    this.message, {
    super.key,
    this.style,
    this.textAlign,
    this.maxLines,
    this.overflow,
    this.softWrap,
    this.values = const {},
  });

  final String message;
  final TextStyle? style;
  final TextAlign? textAlign;
  final int? maxLines;
  final TextOverflow? overflow;
  final bool? softWrap;
  final Map<String, String> values;

  @override
  Widget build(BuildContext context) => Text(
    context.tr(message, values),
    style: style,
    textAlign: textAlign,
    maxLines: maxLines,
    overflow: overflow,
    softWrap: softWrap,
  );
}
