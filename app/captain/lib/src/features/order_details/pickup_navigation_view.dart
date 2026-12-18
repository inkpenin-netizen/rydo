import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../../core/google_maps_navigation.dart';

class PickupNavigationView extends StatefulWidget {
  const PickupNavigationView({
    super.key,
    required this.destination,
    required this.onArrived,
    required this.onModules,
  });
  final Map<String, dynamic>? destination;
  final Future<void> Function() onArrived;
  final VoidCallback onModules;
  @override
  State<PickupNavigationView> createState() => _PickupNavigationViewState();
}

class _PickupNavigationViewState extends State<PickupNavigationView> {
  bool opening = false, arriving = false;
  final transform = TransformationController();
  LatLng? get destinationPosition {
    final latitude =
        widget.destination?['latitude'] ?? widget.destination?['lat'];
    final longitude =
        widget.destination?['longitude'] ?? widget.destination?['lng'];
    final lat = latitude is num
        ? latitude.toDouble()
        : double.tryParse('$latitude');
    final lng = longitude is num
        ? longitude.toDouble()
        : double.tryParse('$longitude');
    if (lat == null ||
        lng == null ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180) {
      return null;
    }
    return LatLng(lat, lng);
  }

  static const teal = Color(0xFF00B9BE), ink = Color(0xFF111827);
  @override
  void dispose() {
    transform.dispose();
    super.dispose();
  }

  void zoom(double factor) {
    final scale = (transform.value.getMaxScaleOnAxis() * factor).clamp(
      1.0,
      3.0,
    );
    transform.value = Matrix4.identity()..scaleByDouble(scale, scale, 1, 1);
  }

  Future<void> openMaps() async {
    setState(() => opening = true);
    try {
      if (!await openGoogleMapsDirections(
        widget.destination,
        allowPlaceSearch: true,
      )) {
        throw StateError('Unable to open Google Maps');
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Could not open Google Maps on this device.'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => opening = false);
    }
  }

  Future<void> arrive() async {
    if (arriving) return;
    setState(() => arriving = true);
    try {
      await widget.onArrived();
    } finally {
      if (mounted) setState(() => arriving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ready =
        googleMapsDirections(widget.destination, allowPlaceSearch: true) !=
        null;
    return Theme(
      data: Theme.of(context).copyWith(
        textTheme: Theme.of(context).textTheme.apply(fontFamily: 'Roboto'),
      ),
      child: Scaffold(
        backgroundColor: const Color(0xFFE9FCFE),
        body: SafeArea(
          child: SingleChildScrollView(
            child: Column(
              children: [
                Row(
                  children: [
                    IconButton(
                      onPressed: arriving
                          ? null
                          : () => Navigator.maybePop(context),
                      icon: const Icon(Icons.arrow_back, color: teal),
                      tooltip: 'Back',
                    ),
                    const Expanded(
                      child: Text(
                        'Pickup Navigation',
                        style: TextStyle(
                          fontSize: 23,
                          fontWeight: FontWeight.w800,
                          color: ink,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: widget.onModules,
                      icon: const Icon(Icons.apps),
                      tooltip: 'All modules',
                    ),
                  ],
                ),
                Image.asset(
                  'assets/images/orders/pickup_navigation_banner.png',
                  height: 135,
                  width: double.infinity,
                  fit: BoxFit.cover,
                ),
                Transform.translate(
                  offset: const Offset(0, -10),
                  child: Container(
                    margin: const EdgeInsets.symmetric(horizontal: 8),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(28),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x1900A6B1),
                          blurRadius: 12,
                          offset: Offset(0, 5),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Row(
                          children: [
                            Icon(
                              Icons.map_outlined,
                              color: Color(0xFF00799D),
                              size: 31,
                            ),
                            SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                'Pickup Navigation',
                                style: TextStyle(
                                  fontSize: 21,
                                  fontWeight: FontWeight.w800,
                                  color: ink,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const CircleAvatar(
                              backgroundColor: Color(0xFFE8FAFC),
                              child: Icon(Icons.location_on, color: teal),
                            ),
                            const SizedBox(width: 9),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${widget.destination?['name'] ?? 'Loading pickup...'}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 16,
                                      color: ink,
                                    ),
                                  ),
                                  Text(
                                    '${widget.destination?['address'] ?? widget.destination?['area'] ?? ''}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF4B5563),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          destinationPosition != null
                              ? 'Pickup location is shown below. Open Google Maps for driving directions.'
                              : ready
                              ? 'Open Google Maps to find this pickup address and check the exact location.'
                              : 'Pickup location is unavailable. Refresh the order before travelling.',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF4B5563),
                          ),
                        ),
                        const SizedBox(height: 16),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(22),
                          child: SizedBox(
                            height: 180,
                            child: destinationPosition != null
                                ? GoogleMap(
                                    initialCameraPosition: CameraPosition(
                                      target: destinationPosition!,
                                      zoom: 15,
                                    ),
                                    markers: {
                                      Marker(
                                        markerId: const MarkerId('pickup'),
                                        position: destinationPosition!,
                                      ),
                                    },
                                    myLocationButtonEnabled: false,
                                  )
                                : Stack(
                                    children: [
                                      Positioned.fill(
                                        child: InteractiveViewer(
                                          transformationController: transform,
                                          minScale: 1,
                                          maxScale: 3,
                                          child: const SizedBox.expand(
                                            child: CustomPaint(
                                              painter: _RouteIllustration(),
                                            ),
                                          ),
                                        ),
                                      ),
                                      Positioned(
                                        left: 10,
                                        bottom: 9,
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 9,
                                            vertical: 5,
                                          ),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withValues(
                                              alpha: .95,
                                            ),
                                            borderRadius: BorderRadius.circular(
                                              10,
                                            ),
                                          ),
                                          child: const Text(
                                            'Route illustration - Navigate in Google Maps',
                                            style: TextStyle(
                                              fontSize: 10,
                                              color: Color(0xFF53616C),
                                            ),
                                          ),
                                        ),
                                      ),
                                      Positioned(
                                        right: 7,
                                        top: 7,
                                        child: Column(
                                          children: [
                                            _control(
                                              Icons.center_focus_strong,
                                              'Reset illustration',
                                              () => transform.value =
                                                  Matrix4.identity(),
                                            ),
                                            const SizedBox(height: 7),
                                            _control(
                                              Icons.add,
                                              'Zoom illustration in',
                                              () => zoom(1.3),
                                            ),
                                            _control(
                                              Icons.remove,
                                              'Zoom illustration out',
                                              () => zoom(1 / 1.3),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                          ),
                        ),
                        const SizedBox(height: 20),
                        DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(28),
                            gradient: const LinearGradient(
                              colors: [Color(0xFF00BDC7), Color(0xFF007D80)],
                            ),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x26009BAA),
                                blurRadius: 8,
                                offset: Offset(0, 4),
                              ),
                            ],
                          ),
                          child: TextButton.icon(
                            onPressed: !ready || opening ? null : openMaps,
                            style: TextButton.styleFrom(
                              foregroundColor: Colors.white,
                              disabledForegroundColor: Colors.white60,
                              minimumSize: const Size(0, 52),
                            ),
                            icon: const Icon(Icons.map_outlined),
                            label: Text(
                              opening
                                  ? 'Opening Google Maps...'
                                  : 'Open Google Maps',
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        OutlinedButton.icon(
                          onPressed: widget.destination == null || arriving
                              ? null
                              : arrive,
                          style: OutlinedButton.styleFrom(
                            foregroundColor: ink,
                            side: const BorderSide(color: teal, width: 1.5),
                            minimumSize: const Size(0, 52),
                            shape: const StadiumBorder(),
                          ),
                          icon: arriving
                              ? const SizedBox(
                                  width: 21,
                                  height: 21,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                )
                              : const Icon(
                                  Icons.add_location_alt_outlined,
                                  color: teal,
                                  size: 28,
                                ),
                          label: Text(
                            arriving
                                ? 'Confirming arrival...'
                                : 'Arrived at Pickup',
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _control(IconData icon, String tooltip, VoidCallback action) =>
      SizedBox(
        width: 32,
        height: 32,
        child: Material(
          color: Colors.white,
          borderRadius: BorderRadius.circular(8),
          elevation: 2,
          child: IconButton(
            padding: EdgeInsets.zero,
            iconSize: 20,
            tooltip: tooltip,
            onPressed: action,
            icon: Icon(icon),
          ),
        ),
      );
}

class _RouteIllustration extends CustomPainter {
  const _RouteIllustration();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = const Color(0xFFF0F2F3),
    );
    final road = Paint()
      ..color = Colors.white
      ..strokeWidth = 8;
    for (double x = -size.height; x < size.width; x += 43) {
      canvas.drawLine(
        Offset(x, 0),
        Offset(x + size.height * .6, size.height),
        road,
      );
    }
    for (double y = 20; y < size.height; y += 39) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y - 22), road);
    }
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(size.width * .68, 16, 54, 35),
        const Radius.circular(10),
      ),
      Paint()..color = const Color(0xFFCFF1CE),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(42, 24, 33, 45),
        const Radius.circular(8),
      ),
      Paint()..color = const Color(0xFFD2F2CC),
    );
    final path = Path()
      ..moveTo(size.width * .17, size.height * .73)
      ..lineTo(size.width * .31, size.height * .68)
      ..lineTo(size.width * .38, size.height * .5)
      ..lineTo(size.width * .58, size.height * .51)
      ..lineTo(size.width * .65, size.height * .29)
      ..lineTo(size.width * .78, size.height * .24);
    canvas.drawPath(
      path,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 11
        ..strokeJoin = StrokeJoin.round,
    );
    canvas.drawPath(
      path,
      Paint()
        ..color = const Color(0xFF008EFF)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 6
        ..strokeJoin = StrokeJoin.round,
    );
    final start = Offset(size.width * .17, size.height * .73),
        end = Offset(size.width * .78, size.height * .24);
    canvas.drawCircle(start, 17, Paint()..color = const Color(0x33008EFF));
    canvas.drawCircle(start, 11, Paint()..color = Colors.white);
    canvas.drawCircle(start, 8, Paint()..color = const Color(0xFF008EFF));
    canvas.drawCircle(
      end.translate(0, -10),
      13,
      Paint()..color = const Color(0xFFFF5546),
    );
    canvas.drawPath(
      Path()
        ..moveTo(end.dx - 10, end.dy - 4)
        ..lineTo(end.dx, end.dy + 9)
        ..lineTo(end.dx + 10, end.dy - 4)
        ..close(),
      Paint()..color = const Color(0xFFFF5546),
    );
    canvas.drawCircle(end.translate(0, -10), 5, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
