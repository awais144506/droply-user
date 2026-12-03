import { NextResponse } from "next/server";

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ token: string }> }
) {
    const { token } = await params;

    if (!token || token === "undefined") {
        return NextResponse.json({ error: "Invalid token" }, { status: 400 });
    }

    return NextResponse.json(
        {
            id: `/order/${token}`,
            name: "Droply Customer",
            short_name: "Droply Order",
            description: "Place your orders instantly",
            start_url: `/order/${token}`,
            scope: `/order/${token}`,
            display: "standalone",
            background_color: "#0f172a",
            theme_color: "#0284c7",
            icons: [
                { src: "/icon2.png", sizes: "192x192", type: "image/png" },
                { src: "/icon2.png", sizes: "300x300", type: "image/png" },
            ],
        },
        {
            headers: {
                "Content-Type": "application/manifest+json",
            },
        }
    );
}