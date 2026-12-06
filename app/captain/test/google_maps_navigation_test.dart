import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/core/google_maps_navigation.dart';

void main() {
  test('coordinates take priority over a text address', () {
    final url = googleMapsDirections({
      'latitude': 13.08,
      'longitude': 80.27,
      'address': 'An imprecise address',
    });
    expect(url?.queryParameters['destination'], '13.08,80.27');
    expect(url?.queryParameters['travelmode'], 'driving');
  });

  test('delivery does not navigate from a name and area alone', () {
    expect(googleMapsDirections({'name': 'Customer', 'area': 'Adyar'}), isNull);
    expect(googleMapsDirections({'address': '12 Main Street, Chennai'}), isNotNull);
  });
}
