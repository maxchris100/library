import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter_blurhash/flutter_blurhash.dart';

/// A progressive, cache-backed image loader widget for Flutter.
///
/// It integrates:
/// * [CachedNetworkImage] for network image loading and caching.
/// * [BlurHash] for fast, beautiful blur placeholders.
/// * Dominant/fallback colors for instant visual feedback.
/// * Progressive image loading (low-res preview transitioning to high-res).
/// * Smooth fade-in cross-fades between all states.
class ImageCachePlaceholder extends StatelessWidget {
  /// The high-res network image URL.
  final String? imageUrl;

  /// The path to the local asset image.
  final String? assetPath;

  /// The byte data for memory-loaded images.
  final Uint8List? bytes;

  /// The low-res preview network URL for progressive loading.
  final String? lowResImageUrl;

  /// The path to a low-res asset image for progressive loading.
  final String? lowResAssetPath;

  /// The base64-like BlurHash string used as a placeholder.
  final String? blurHash;

  /// Solid color displayed instantly before the blurhash compiles or loads.
  /// Defaults to a light gray `Color(0xFFEEEEEE)` if not provided.
  final Color? dominantColor;

  /// Width of the image container.
  final double? width;

  /// Height of the image container.
  final double? height;

  /// How the image should be inscribed into the box.
  /// Defaults to [BoxFit.cover].
  final BoxFit fit;

  /// Alignment of the image within the container.
  /// Defaults to [Alignment.center].
  final Alignment alignment;

  /// Duration of the cross-fade animation between stages.
  /// Defaults to `300 milliseconds`.
  final Duration fadeDuration;

  /// Custom widget to show if loading fails.
  /// If null, displays a fallback icon and error indicator.
  final Widget? errorWidget;

  /// Custom widget to use as the base placeholder instead of dominantColor/blurHash.
  final Widget? customPlaceholder;

  /// Optional headers for network image requests.
  final Map<String, String>? headers;

  /// Optional cache key for [CachedNetworkImage].
  final String? cacheKey;

  /// Optional custom cache manager for [CachedNetworkImage].
  final dynamic cacheManager; // BaseCacheManager type from flutter_cache_manager

  /// Custom border radius for clipping the image.
  final BorderRadius? borderRadius;

  /// Custom image builder to modify the rendering of the final loaded image.
  final Widget Function(BuildContext context, ImageProvider imageProvider)? imageBuilder;

  const ImageCachePlaceholder({
    super.key,
    this.imageUrl,
    this.assetPath,
    this.bytes,
    this.lowResImageUrl,
    this.lowResAssetPath,
    this.blurHash,
    this.dominantColor = const Color(0xFFF3F4F6), // Tailwind gray-100 style
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.alignment = Alignment.center,
    this.fadeDuration = const Duration(milliseconds: 400),
    this.errorWidget,
    this.customPlaceholder,
    this.headers,
    this.cacheKey,
    this.cacheManager,
    this.borderRadius,
    this.imageBuilder,
  }) : assert(
          (imageUrl != null || assetPath != null || bytes != null),
          'You must provide at least one image source: imageUrl, assetPath, or bytes.',
        );

  /// Helper to wrap widgets with borders if [borderRadius] is specified.
  Widget _clipIfNeeded(Widget child) {
    if (borderRadius != null) {
      return ClipRRect(
        borderRadius: borderRadius!,
        child: child,
      );
    }
    return child;
  }

  /// Base placeholder builder (Dominant Color -> BlurHash).
  Widget _buildBasePlaceholder(BuildContext context) {
    if (customPlaceholder != null) {
      return customPlaceholder!;
    }

    final solidBackground = Container(
      width: width,
      height: height,
      color: dominantColor ?? const Color(0xFFF3F4F6),
    );

    if (blurHash != null && blurHash!.isNotEmpty) {
      return Stack(
        children: [
          solidBackground,
          PositionfulBlurHash(
            hash: blurHash!,
            fit: fit,
            alignment: alignment,
          ),
        ],
      );
    }

    return solidBackground;
  }

  /// Intermediate progressive placeholder builder (Dominant/BlurHash -> Low-Res Image).
  Widget _buildProgressivePlaceholder(BuildContext context) {
    final basePlaceholder = _buildBasePlaceholder(context);

    // If low-res network image is available
    if (lowResImageUrl != null && lowResImageUrl!.isNotEmpty) {
      return CachedNetworkImage(
        imageUrl: lowResImageUrl!,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        httpHeaders: headers,
        cacheManager: cacheManager,
        fadeInDuration: fadeDuration,
        fadeOutDuration: fadeDuration,
        placeholder: (context, url) => basePlaceholder,
        errorWidget: (context, url, error) => basePlaceholder,
      );
    }

    // If low-res asset is available
    if (lowResAssetPath != null && lowResAssetPath!.isNotEmpty) {
      return Image.asset(
        lowResAssetPath!,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
          if (wasSynchronouslyLoaded) return child;
          return AnimatedCrossFade(
            firstChild: basePlaceholder,
            secondChild: child,
            crossFadeState: frame == null
                ? CrossFadeState.showFirst
                : CrossFadeState.showSecond,
            duration: fadeDuration,
          );
        },
        errorBuilder: (context, error, stackTrace) => basePlaceholder,
      );
    }

    return basePlaceholder;
  }

  /// Fallback widget in case of loading error.
  Widget _buildErrorWidget(BuildContext context, dynamic error) {
    if (errorWidget != null) {
      return errorWidget!;
    }

    return Container(
      width: width,
      height: height,
      color: const Color(0xFFFEE2E2), // soft red
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.broken_image_rounded,
              color: Colors.red.shade400,
              size: 32,
            ),
            const SizedBox(height: 4),
            Text(
              'Failed to load image',
              style: TextStyle(
                color: Colors.red.shade700,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget imageWidget;
    final progressivePlaceholder = _buildProgressivePlaceholder(context);

    if (imageUrl != null) {
      // Network source (cached)
      imageWidget = CachedNetworkImage(
        imageUrl: imageUrl!,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        httpHeaders: headers,
        cacheKey: cacheKey,
        cacheManager: cacheManager,
        fadeInDuration: fadeDuration,
        fadeOutDuration: fadeDuration,
        placeholder: (context, url) => progressivePlaceholder,
        errorWidget: (context, url, error) => _buildErrorWidget(context, error),
        imageBuilder: imageBuilder,
      );
    } else if (assetPath != null) {
      // Asset source
      imageWidget = Image.asset(
        assetPath!,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
          if (wasSynchronouslyLoaded) return child;
          return AnimatedCrossFade(
            firstChild: progressivePlaceholder,
            secondChild: child,
            crossFadeState: frame == null
                ? CrossFadeState.showFirst
                : CrossFadeState.showSecond,
            duration: fadeDuration,
          );
        },
        errorBuilder: (context, error, stackTrace) =>
            _buildErrorWidget(context, error),
      );
    } else if (bytes != null) {
      // Memory source
      imageWidget = Image.memory(
        bytes!,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
          if (wasSynchronouslyLoaded) return child;
          return AnimatedCrossFade(
            firstChild: progressivePlaceholder,
            secondChild: child,
            crossFadeState: frame == null
                ? CrossFadeState.showFirst
                : CrossFadeState.showSecond,
            duration: fadeDuration,
          );
        },
        errorBuilder: (context, error, stackTrace) =>
            _buildErrorWidget(context, error),
      );
    } else {
      imageWidget = _buildErrorWidget(context, 'No source image specified');
    }

    return SizedBox(
      width: width,
      height: height,
      child: _clipIfNeeded(imageWidget),
    );
  }
}

/// Helper wrapper for [BlurHash] that sizes itself and behaves responsively.
class PositionfulBlurHash extends StatelessWidget {
  final String hash;
  final BoxFit fit;
  final Alignment alignment;

  const PositionfulBlurHash({
    super.key,
    required this.hash,
    required this.fit,
    required this.alignment,
  });

  @override
  Widget build(BuildContext context) {
    return Positioned.fill(
      child: BlurHash(
        hash: hash,
        imageFit: fit,
        alignment: alignment,
      ),
    );
  }
}
