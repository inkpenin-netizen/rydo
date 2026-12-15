import 'package:captain/src/core/widgets/bike_loader.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import '../../core/captain_locale.dart';
import '../../core/captain_api.dart';
import '../../core/splash_config.dart';
import 'package:video_player/video_player.dart';

import '../onboarding/onboarding_screen.dart';
import '../dashboard/dashboard_screen.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with WidgetsBindingObserver {
  VideoPlayerController? _video;
  bool _usingRemote = false;
  bool _fallingBack = false;
  Timer? _safetyTimer;
  bool _ready = false;
  bool _leaving = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _safetyTimer = Timer(const Duration(seconds: 30), _continue);
    _startVideo();
  }

  Future<void> _startVideo() async {
    final url = await SplashConfig.videoUrl();
    if (!mounted || _leaving) return;
    _usingRemote = url != null;
    await _playVideo(
      url == null
          ? VideoPlayerController.asset('assets/video/captain_splash.mp4')
          : VideoPlayerController.networkUrl(url),
    );
  }

  Future<void> _playVideo(VideoPlayerController controller) async {
    _video = controller;
    try {
      await controller.initialize().timeout(const Duration(seconds: 5));
      if (!mounted || _leaving || _video != controller) return;
      await controller.setLooping(false);
      if (!mounted || _leaving || _video != controller) return;
      controller.addListener(_onVideoChanged);
      setState(() => _ready = true);
      if (WidgetsBinding.instance.lifecycleState == null ||
          WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed) {
        await controller.play();
      }
    } catch (_) {
      if (mounted && !_leaving && _video == controller) {
        await _handleFailure();
      }
    }
  }

  Future<void> _handleFailure() async {
    if (!mounted || _leaving || _fallingBack) return;
    if (!_usingRemote) {
      _continue();
      return;
    }
    _fallingBack = true;
    _usingRemote = false;
    final old = _video;
    _video = null;
    old?.removeListener(_onVideoChanged);
    setState(() => _ready = false);
    try {
      await old?.dispose();
    } catch (_) {
      /* Continue with the asset. */
    }
    if (!mounted || _leaving) return;
    _fallingBack = false;
    await _playVideo(
      VideoPlayerController.asset('assets/video/captain_splash.mp4'),
    );
  }

  void _onVideoChanged() {
    if (!mounted || _leaving || _video == null) return;
    final value = _video!.value;
    if (value.hasError) {
      unawaited(_handleFailure());
    } else if (value.isInitialized &&
        value.duration > Duration.zero &&
        value.position >= value.duration) {
      _continue();
    }
  }

  Future<void> _continue() async {
    if (!mounted || _leaving) return;
    _leaving = true;
    _safetyTimer?.cancel();
    _video?.pause();
    final signedIn = await CaptainApi.instance.restoreSession();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => signedIn
            ? const DashboardScreen()
            : const OnboardingScreen(),
      ),
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!_ready || _leaving) return;
    if (state == AppLifecycleState.resumed) {
      _video?.play();
    } else {
      _video?.pause();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _safetyTimer?.cancel();
    _video?.removeListener(_onVideoChanged);
    _video?.dispose();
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
              width: _video!.value.size.width,
              height: _video!.value.size.height,
              child: VideoPlayer(_video!),
            ),
          )
        else
          const Center(child: BikeLoader(color: Colors.white)),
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
