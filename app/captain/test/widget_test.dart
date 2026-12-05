import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/app.dart';
import 'package:captain/src/core/module_catalog.dart';

void main() {
  testWidgets('Captain onboarding opens login', (tester) async {
    await tester.pumpWidget(const CaptainApp());
    expect(find.text('Deliver Medicines\nSafely & On Time'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome Back'), findsOneWidget);
  });

  testWidgets('all Captain module routes render', (tester) async {
    await tester.pumpWidget(const CaptainApp());
    for (final module in captainModules.skip(1)) {
      final navigator = Navigator.of(
        tester.element(find.byType(Scaffold).first),
      );
      navigator.pushNamed('/${module.id}');
      await tester.pumpAndSettle();
      expect(find.text(module.title), findsWidgets);
      navigator.pop();
      await tester.pumpAndSettle();
    }
  });
}
