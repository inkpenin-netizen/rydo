import 'package:captain/src/core/captain_api.dart';
import 'package:captain/src/features/kyc/kyc_screen.dart';
import 'package:captain/src/features/vehicle/vehicle_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('identity upload offers gallery and PDF selection', (
    tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: KycScreen()));
    await tester.tap(find.text('Identity Proof'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Upload here'));
    await tester.tap(find.text('Upload here'));
    await tester.pumpAndSettle();
    expect(find.text('Choose from gallery'), findsOneWidget);
    expect(find.text('Choose image or PDF file'), findsOneWidget);
    Navigator.of(tester.element(find.text('Choose from gallery'))).pop();
    await tester.pumpAndSettle();
    expect(find.text('Upload here'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets(
    'KYC cannot submit before all required documents are selected',
    (tester) async {
      await tester.pumpWidget(const MaterialApp(home: KycScreen()));
      await tester.ensureVisible(find.text('Verify & Continue'));
      await tester.tap(find.text('Verify & Continue'));
      await tester.pumpAndSettle();
      expect(find.text('Select all four documents first.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
    skip: !CaptainApi.instance.enabled,
  );
  for (final width in [320.0, 600.0]) {
    testWidgets(
      'real vehicle setup validates required fields at $width',
      (tester) async {
        tester.view.physicalSize = Size(width, 720);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(const MaterialApp(home: VehicleScreen()));
        await tester.ensureVisible(find.text('Submit application'));
        await tester.tap(find.text('Submit application'));
        await tester.pumpAndSettle();
        expect(find.text('Enter your vehicle registration'), findsOneWidget);
        expect(find.text('Enter your vehicle model'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
      skip: !CaptainApi.instance.enabled,
    );
  }
}
