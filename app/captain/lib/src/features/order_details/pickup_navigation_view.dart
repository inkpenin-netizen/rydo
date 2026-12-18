import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import '../../core/captain_api.dart';

class PickupNavigationView extends StatefulWidget {
  const PickupNavigationView({
    super.key,
    required this.orderId,
    this.pickup = true,
    required this.destination,
    required this.onArrived,
    required this.onModules,
  });
  final String orderId;
  final bool pickup;
  final Map<String, dynamic>? destination;
  final Future<void> Function() onArrived;
  final VoidCallback onModules;
  @override
  State<PickupNavigationView> createState() => _PickupNavigationViewState();
}

class _PickupNavigationViewState extends State<PickupNavigationView> {
  bool loadingRoute = false, arriving = false;
  List<LatLng> routePoints = const [];
  int? distanceMeters, durationSeconds;
  String? routeError;
  Timer? routeTimer;
  GoogleMapController? mapController;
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
  void initState() {
    super.initState();
    unawaited(refreshRoute());
    routeTimer = Timer.periodic(
      const Duration(seconds: 30),
      (_) => unawaited(refreshRoute()),
    );
  }

  Future<void> refreshRoute() async {
    if (loadingRoute || widget.orderId.isEmpty || destinationPosition == null) {
      return;
    }
    setState(() => loadingRoute = true);
    try {
      final route = await CaptainApi.instance.drivingRoute(
        widget.orderId,
        pickup: widget.pickup,
      );
      final points = _decodePolyline('${route['encodedPolyline'] ?? ''}');
      if (points.isEmpty) throw StateError('No road route found');
      if (!mounted) return;
      setState(() {
        routePoints = points;
        distanceMeters = (route['distanceMeters'] as num).round();
        durationSeconds = (route['durationSeconds'] as num).round();
        routeError = null;
      });
      _fitRoute();
    } catch (error) {
      if (mounted) setState(() => routeError = '$error');
    } finally {
      if (mounted) setState(() => loadingRoute = false);
    }
  }

  void _fitRoute() {
    if (mapController == null || routePoints.isEmpty) return;
    final points = [...routePoints, destinationPosition!];
    final south = points.map((p) => p.latitude).reduce((a, b) => a < b ? a : b);
    final north = points.map((p) => p.latitude).reduce((a, b) => a > b ? a : b);
    final west = points.map((p) => p.longitude).reduce((a, b) => a < b ? a : b);
    final east = points.map((p) => p.longitude).reduce((a, b) => a > b ? a : b);
    mapController!.animateCamera(
      CameraUpdate.newLatLngBounds(
        LatLngBounds(
          southwest: LatLng(south - .0004, west - .0004),
          northeast: LatLng(north + .0004, east + .0004),
        ),
        36,
      ),
    );
  }

  static List<LatLng> _decodePolyline(String encoded) {
    final points = <LatLng>[];
    var index = 0, lat = 0, lng = 0;
    while (index < encoded.length) {
      int read() {
        var shift = 0, result = 0, value = 0;
        do {
          if (index >= encoded.length) {
            throw const FormatException('Invalid route');
          }
          value = encoded.codeUnitAt(index++) - 63;
          result |= (value & 0x1f) << shift;
          shift += 5;
        } while (value >= 0x20);
        return result.isOdd ? ~(result >> 1) : result >> 1;
      }

      lat += read();
      lng += read();
      points.add(LatLng(lat / 1e5, lng / 1e5));
    }
    return points;
  }

  @override
  void dispose() {
    routeTimer?.cancel();
    mapController?.dispose();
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
                    Expanded(
                      child: Text(
                        widget.pickup
                            ? 'Pickup Navigation'
                            : 'Delivery Navigation',
                        style: const TextStyle(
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
                  widget.pickup
                      ? 'assets/images/orders/pickup_navigation_banner.png'
                      : 'assets/images/orders/delivery_header.png',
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
                        Row(
                          children: [
                            Icon(
                              Icons.map_outlined,
                              color: Color(0xFF00799D),
                              size: 31,
                            ),
                            SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                widget.pickup
                                    ? 'Pickup Navigation'
                                    : 'Delivery Navigation',
                                style: const TextStyle(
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
                        if (distanceMeters != null && durationSeconds != null)
                          Text(
                            '${(distanceMeters! / 1000).toStringAsFixed(2)} km  •  ${((durationSeconds! / 60).ceil())} min driving',
                            style: const TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                              color: teal,
                            ),
                          )
                        else
                          Text(
                            destinationPosition == null
                                ? 'Destination coordinates are unavailable.'
                                : loadingRoute
                                ? 'Finding road route...'
                                : routeError ??
                                      'Refresh to find the road route.',
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF4B5563),
                            ),
                          ),
                        if (routeError != null && destinationPosition != null)
                          Align(
                            alignment: Alignment.centerLeft,
                            child: TextButton.icon(
                              onPressed: loadingRoute ? null : refreshRoute,
                              icon: const Icon(Icons.refresh),
                              label: const Text('Retry road route'),
                            ),
                          ),
                        const SizedBox(height: 16),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(22),
                          child: SizedBox(
                            height: 300,
                            child: destinationPosition != null
                                ? GoogleMap(
                                    onMapCreated: (controller) {
                                      mapController = controller;
                                      _fitRoute();
                                    },
                                    initialCameraPosition: CameraPosition(
                                      target: destinationPosition!,
                                      zoom: 15,
                                    ),
                                    markers: {
                                      if (routePoints.isNotEmpty)
                                        Marker(
                                          markerId: const MarkerId('rider'),
                                          position: routePoints.first,
                                        ),
                                      Marker(
                                        markerId: MarkerId(
                                          widget.pickup ? 'pickup' : 'delivery',
                                        ),
                                        position: destinationPosition!,
                                      ),
                                    },
                                    polylines: routePoints.isEmpty
                                        ? {}
                                        : {
                                            Polyline(
                                              polylineId: const PolylineId(
                                                'driving_route',
                                              ),
                                              points: routePoints,
                                              color: const Color(0xFF1677F2),
                                              width: 6,
                                            ),
                                          },
                                    myLocationEnabled: true,
                                    myLocationButtonEnabled: true,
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
                                            'Route preview unavailable',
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
                            onPressed:
                                loadingRoute || destinationPosition == null
                                ? null
                                : refreshRoute,
                            style: TextButton.styleFrom(
                              foregroundColor: Colors.white,
                              disabledForegroundColor: Colors.white60,
                              minimumSize: const Size(0, 52),
                            ),
                            icon: const Icon(Icons.refresh),
                            label: Text(
                              loadingRoute
                                  ? 'Updating route...'
                                  : 'Refresh route',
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
                                : widget.pickup
                                ? 'Arrived at Pickup'
                                : 'Arrived at Delivery',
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
