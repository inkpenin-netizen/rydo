import 'dart:async';

import 'package:flutter/material.dart';
import '../../core/captain_locale.dart';
import 'package:video_player/video_player.dart';

import '../onboarding/onboarding_screen.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with WidgetsBindingObserver {
  late final VideoPlayerController _video;
  Timer? _safetyTimer;
  bool _ready = false;
  bool _leaving = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _video = VideoPlayerController.asset('assets/video/captain_splash.mp4');
    _video.addListener(_onVideoChanged);
    _safetyTimer = Timer(const Duration(seconds: 30), _continue);
    _startVideo();
  }

  Future<void> _startVideo() async {
    try {
      await _video.initialize().timeout(const Duration(seconds: 8));
      if (!mounted || _leaving) return;
      await _video.setLooping(false);
      if (!mounted || _leaving) return;
      setState(() => _ready = true);
      await _video.play();
    } catch (_) {
      _continue();
    }
  }

  void _onVideoChanged() {
    if (!mounted || _leaving) return;
    final value = _video.value;
    if (value.hasError ||
        (value.isInitialized &&
            value.duration > Duration.zero &&
            value.position >= value.duration)) {
      _continue();
    }
  }

  void _continue() {
    if (!mounted || _leaving) return;
    _leaving = true;
    _safetyTimer?.cancel();
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const OnboardingScreen()),
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!_ready || _leaving) return;
    if (state == AppLifecycleState.resumed) {
      _video.play();
    } else {
      _video.pause();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _safetyTimer?.cancel();
    _video.removeListener(_onVideoChanged);
    _video.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xFF042B46),
    body: Stack(
      fit: StackFit.expand,
      children: [
        if (_ready)
          FittedBox(
            fit: BoxFit.cover,
            child: SizedBox(
              width: _video.value.size.width,
              height: _video.value.size.height,
              child: VideoPlayer(_video),
            ),
          )
        else
          const Center(
            child: CircularProgressIndicator(color: Colors.white),
          ),
        Positioned(
          top: 0,
          right: 0,
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: TextButton(
                onPressed: _continue,
                style: TextButton.styleFrom(
                  backgroundColor: Colors.black54,
                  foregroundColor: Colors.white,
                ),
                child: const CaptainText('Skip'),
              ),
            ),
          ),
        ),
      ],
    ),
  );
}
