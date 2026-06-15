"use client";

import React, { useState, useEffect } from 'react';
import Image, { ImageProps } from 'next/image';

export interface CachedImageProps extends Omit<ImageProps, 'placeholder' | 'blurDataURL'> {
  /**
   * The pre-generated base64 or SVG placeholder data URL.
   * If not provided, it will render without a placeholder.
   */
  placeholderDataURL?: string;

  /**
   * The duration of the fade transition in milliseconds.
   * @default 400
   */
  animationDuration?: number;

  /**
   * The CSS transition timing function.
   * @default 'ease-out'
   */
  transitionTiming?: string;

  /**
   * Custom style for the outer container.
   */
  containerStyle?: React.CSSProperties;

  /**
   * Custom className for the outer container.
   */
  containerClassName?: string;

  /**
   * Custom style for the inner Image element.
   */
  imageStyle?: React.CSSProperties;
}

export const CachedImage: React.FC<CachedImageProps> = ({
  src,
  alt,
  placeholderDataURL,
  animationDuration = 400,
  transitionTiming = 'ease-out',
  containerStyle,
  containerClassName,
  imageStyle,
  className,
  onLoad,
  fill,
  style,
  ...rest
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [showPlaceholder, setShowPlaceholder] = useState(!!placeholderDataURL);

  useEffect(() => {
    if (!placeholderDataURL) {
      setShowPlaceholder(false);
    } else {
      setShowPlaceholder(true);
    }
  }, [placeholderDataURL]);

  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement, Event>) => {
    setIsLoaded(true);
    if (onLoad) {
      onLoad(event);
    }
    // Remove the placeholder layer after transition finishes
    setTimeout(() => {
      setShowPlaceholder(false);
    }, animationDuration);
  };

  // Determine container styling. Supports fully responsive layouts.
  const wrapperStyle: React.CSSProperties = fill
    ? {
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        ...containerStyle,
      }
    : {
        position: 'relative',
        display: 'block', // default block for responsiveness
        width: '100%',
        height: 'auto',
        overflow: 'hidden',
        ...containerStyle,
      };

  const placeholderOverlayStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundImage: placeholderDataURL ? `url("${placeholderDataURL}")` : 'none',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    opacity: isLoaded ? 0 : 1,
    transition: `opacity ${animationDuration}ms ${transitionTiming}`,
    zIndex: 1,
    pointerEvents: 'none',
    filter: 'blur(8px)',
    transform: 'scale(1.1)', // prevent white blurred edges
  };

  const imgStyle: React.CSSProperties = {
    display: 'block',
    width: '100%',
    height: fill ? '100%' : 'auto',
    objectFit: fill ? 'cover' : undefined,
    opacity: placeholderDataURL ? (isLoaded ? 1 : 0) : 1,
    transition: placeholderDataURL
      ? `opacity ${animationDuration}ms ${transitionTiming}`
      : 'none',
    ...style,
    ...imageStyle,
  };

  return (
    <div style={wrapperStyle} className={containerClassName}>
      {showPlaceholder && placeholderDataURL && (
        <div style={placeholderOverlayStyle} aria-hidden="true" />
      )}
      <Image
        src={src}
        alt={alt}
        fill={fill}
        onLoad={handleLoad}
        style={imgStyle}
        className={className}
        {...rest}
      />
    </div>
  );
};
