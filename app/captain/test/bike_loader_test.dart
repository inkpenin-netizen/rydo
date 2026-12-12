import 'dart:async';
import 'package:captain/src/core/widgets/bike_loader.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('bike fits compact buttons and respects reduced motion', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: MediaQuery(
          data: MediaQueryData(disableAnimations: true),
          child: Scaffold(
            body: SizedBox.square(dimension: 14, child: BikeLoader()),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Loading...'), findsOneWidget);
    expect(tester.takeException(), isNull);
    expect(tester.binding.hasScheduledFrame, isFalse);
  });

  testWidgets('pull to refresh shows bike until request completes', (
    tester,
  ) async {
    final pending = Completer<void>();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: BikeRefreshIndicator(
            onRefresh: () => pending.future,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [SizedBox(height: 100, child: Text('Orders'))],
            ),
          ),
        ),
      ),
    );
    await tester.drag(find.byType(ListView), const Offset(0, 400));
    await tester.pump(const Duration(seconds: 1));
    expect(find.byType(BikeLoader), findsOneWidget);
    pending.complete();
    await tester.pumpAndSettle();
    expect(find.byType(BikeLoader), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
