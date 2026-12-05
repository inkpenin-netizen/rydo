import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/app.dart';

void main() {
  testWidgets('Captain app shows its home screen', (tester) async {
    await tester.pumpWidget(const CaptainApp());
    expect(find.text('Welcome to Captain'), findsOneWidget);
  });
}
