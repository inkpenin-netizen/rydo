import 'package:captain/src/core/captain_api.dart';
import 'package:captain/src/features/kyc/kyc_screen.dart';
import 'package:captain/src/features/vehicle/vehicle_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('KYC cannot submit before all required documents are selected', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: KycScreen()));
    await tester.ensureVisible(find.text('Continue'));
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Select all four documents first.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: !CaptainApi.instance.enabled);
  for (final width in [320.0, 600.0]) {
    testWidgets('real vehicle setup validates required fields at $width', (tester) async {
      tester.view.physicalSize = Size(width, 720);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(const MaterialApp(home: VehicleScreen()));
      await tester.ensureVisible(find.text('Continue to Dashboard'));
      await tester.tap(find.text('Continue to Dashboard'));
      await tester.pumpAndSettle();
      expect(find.text('Enter your vehicle registration'), findsOneWidget);
      expect(find.text('Enter your vehicle model'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }, skip: !CaptainApi.instance.enabled);
  }
}
