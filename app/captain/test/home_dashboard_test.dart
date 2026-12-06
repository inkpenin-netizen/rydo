import 'package:captain/src/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  for (final width in [320.0, 392.0]) {
    testWidgets('home layout and actions work at width $width', (tester) async {
      tester.view.physicalSize = Size(width, 770);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(const CaptainApp(showSplash: false));
      Navigator.of(
        tester.element(find.byType(Scaffold).first),
      ).pushNamed('/dashboard');
      await tester.pumpAndSettle();
      expect(find.text('Active Order'), findsOneWidget);
      expect(find.text('₹1,260'), findsOneWidget);
      expect(find.text('Suryaprakash S.'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.ensureVisible(find.text('Continue Delivery'));
      await tester.tap(find.text('Continue Delivery'));
      await tester.pumpAndSettle();
      expect(find.text('Delivery Task'), findsWidgets);
      Navigator.of(tester.element(find.byType(Scaffold).first)).pop();
      await tester.pumpAndSettle();
      await tester.tap(find.text('Profile'));
      await tester.pumpAndSettle();
      expect(find.text('My Profile'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
