import 'package:flutter_test/flutter_test.dart';
import 'package:medical/src/app.dart';

void main() {
  testWidgets('Medical app shows its home screen', (tester) async {
    await tester.pumpWidget(const MedicalApp());
    expect(find.text('Welcome to Medical'), findsOneWidget);
  });
}
