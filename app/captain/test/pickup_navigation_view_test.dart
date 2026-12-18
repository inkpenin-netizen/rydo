import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/features/order_details/pickup_navigation_view.dart';

void main() {
  testWidgets('pickup layout fits and arrival invokes order action', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    var arrived = false;
    await tester.pumpWidget(
      MaterialApp(
        home: PickupNavigationView(
          orderId: '',
          destination: {
            'name': 'Test pickup',
            'address': 'Test pickup, Erode',
            'latitude': 11.341,
            'longitude': 77.7172,
          },
          onArrived: () async {
            arrived = true;
          },
          onModules: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.ensureVisible(find.text('Arrived at Pickup'));
    await tester.tap(find.text('Arrived at Pickup'));
    await tester.pumpAndSettle();
    expect(arrived, isTrue);
    expect(tester.takeException(), isNull);
  });
}
