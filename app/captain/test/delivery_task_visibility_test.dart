import 'package:captain/src/features/order_details/delivery_task_view.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  for (final status in ['accepted', 'at_pickup', 'picked_up', 'at_delivery']) {
    testWidgets('customer visibility for $status', (tester) async {
      tester.view.physicalSize = const Size(540, 1400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        MaterialApp(
          home: DeliveryTaskView(
            order: {
              'id': 'test',
              'status': status,
              'store': {'name': 'Test Pharmacy', 'address': 'Pickup Street'},
              'customer': {
                'name': 'Private Customer',
                'address': 'Private Address',
              },
            },
            loading: false,
            demo: false,
            navigate: (_) {},
            refresh: () async {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      final visible = ['picked_up', 'at_delivery'].contains(status);
      expect(find.text('Test Pharmacy'), findsOneWidget);
      expect(
        find.text('Private Customer'),
        visible ? findsOneWidget : findsNothing,
      );
      expect(
        find.text('Private Address'),
        visible ? findsOneWidget : findsNothing,
      );
      expect(find.text('View location'), findsWidgets);
      expect(find.text('Route illustration'), findsNothing);
      expect(tester.takeException(), isNull);
    });
  }
}
