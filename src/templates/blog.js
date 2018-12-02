import React from "react"
import { graphql } from "gatsby"
import "./../components/layout.css"
import {withPrefix} from "gatsby"

export default function Template({
  data, // this prop will be injected by the GraphQL query below.
}) {
  const { markdownRemark } = data // data.markdownRemark holds our post data
  const { frontmatter, html } = markdownRemark
  return (
      <div className="blog-post-container">
        <div className="image-magikarp" style={ 
          {
            backgroundImage: `url(./images/covers/${frontmatter.magikarp})`
          }
        }>
        </div>
        <div className="content">
          <img src={withPrefix('/images/cover/charo.jpg')} alt="Logo" />;
          <div className="blog-post">
            <h1>{frontmatter.title}</h1>
            <h2>{frontmatter.date}</h2>
            {frontmatter.magikarp}
            <div
              className="blog-post-content"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </div>
      </div>
  )
}

export const pageQuery = graphql`
  query($path: String!) {
    markdownRemark(frontmatter: { path: { eq: $path } }) {
      html
      frontmatter {
        date(formatString: "MMMM DD, YYYY")
        path
        title
        magikarp
      }
    }
  }`;