import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/app.dart';
import 'package:captain/src/core/module_catalog.dart';
import 'package:captain/src/features/errors/error_screen.dart';

void main() {
  testWidgets('error illustrations render on their routes', (tester) async {
    await tester.pumpWidget(const CaptainApp());
    for (final kind in CaptainErrorKind.values) {
      final navigator = Navigator.of(
        tester.element(find.byType(Scaffold).first),
      );
      final path = switch (kind) {
        CaptainErrorKind.applicationCrash => 'application_crash',
        CaptainErrorKind.locationOff => 'location_off',
        CaptainErrorKind.network => 'network',
        CaptainErrorKind.permissionDenied => 'permission_denied',
        CaptainErrorKind.server => 'server',
        CaptainErrorKind.sessionExpired => 'session_expired',
      };
      navigator.pushNamed('/error/$path');
      await tester.pumpAndSettle();
      expect(find.text(kind.title), findsOneWidget);
      expect(
        find.byWidgetPredicate(
          (widget) =>
              widget is Image &&
              widget.image is AssetImage &&
              (widget.image as AssetImage).assetName == kind.image,
        ),
        findsOneWidget,
      );
      navigator.pop();
      await tester.pumpAndSettle();
    }
  });
  testWidgets('four onboarding pages lead to login', (tester) async {
    await tester.pumpWidget(const CaptainApp());
    expect(find.text('Deliver Medicines\nSafely & On Time'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Receive & Pick Up\nOrders Easily'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Navigate & Deliver\nHassle-Free'), findsOneWidget);
    await tester.tap(find.text('Get Started'));
    await tester.pumpAndSettle();
    expect(find.text('Earn, Track & Grow'), findsOneWidget);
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

  testWidgets('demo navigation follows the module order', (tester) async {
    await tester.pumpWidget(const CaptainApp());
    for (var page = 0; page < 4; page++) {
      await tester.tap(find.text('Get Started'));
      await tester.pumpAndSettle();
    }
    for (var index = 1; index < captainModules.length - 1; index++) {
      final next = captainModules[index + 1];
      final link = find.text('Next: ${next.title}');
      await tester.dragUntilVisible(
        link,
        find.byType(ListView).last,
        const Offset(0, -180),
      );
      await tester.pumpAndSettle();
      await tester.tap(link);
      await tester.pumpAndSettle();
      expect(find.text(next.title), findsWidgets);
    }
  });
}
